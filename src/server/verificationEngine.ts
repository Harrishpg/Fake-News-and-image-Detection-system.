import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  validateClientUrlInput,
  validateTextClaimInput,
  type ConfidenceLevel,
  type EvidenceItem,
  type ExtractedEntities,
  type ImageAnalysisFindings,
  type InputType,
  type VerificationProgressEvent,
  type VerificationReport,
  type Verdict,
} from '../lib/verificationTypes';
import {
  assertPublicResolvableUrl,
  extractArticleContentFromHtml,
  extractGroundedCitationsFromSteps,
  reconcileGroundedSources,
  type ExtractedArticleData,
  type GroundedCitation,
} from './urlSafety';

export interface VerifyRequestPayload {
  inputType: InputType;
  text?: string;
  url?: string;
  imageBase64?: string;
  imageMimeType?: string;
  imageFileName?: string;
  imageContextNote?: string;
}

export class VerificationError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new VerificationError(
      'MISSING_GEMINI_API_KEY',
      'The server-side GEMINI_API_KEY secret is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable AI verification.',
      503,
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new VerificationError(
              'UPSTREAM_TIMEOUT',
              `${label} timed out after ${Math.round(ms / 1000)} seconds. Please try again.`,
              504,
            ),
          );
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchPublicArticleSafely(rawUrl: string): Promise<{
  finalUrl: string;
  article?: ExtractedArticleData;
  fetchNote?: string;
}> {
  let currentUrl = (await assertPublicResolvableUrl(rawUrl)).toString();
  const maxRedirects = 3;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'TruthLensAI-FactVerifier/1.0 (+https://truthlens.local)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return { finalUrl: currentUrl, fetchNote: `Redirect (${response.status}) without destination.` };
        }
        const resolvedNext = new URL(location, currentUrl).toString();
        currentUrl = (await assertPublicResolvableUrl(resolvedNext)).toString();
        continue;
      }

      if (!response.ok) {
        return {
          finalUrl: currentUrl,
          fetchNote: `HTTP ${response.status} when fetching target page directly.`,
        };
      }

      const contentType = response.headers.get('content-type') || '';
      if (
        !contentType.includes('text/html') &&
        !contentType.includes('text/plain') &&
        !contentType.includes('application/xhtml')
      ) {
        return {
          finalUrl: currentUrl,
          fetchNote: `Target URL returned non-HTML content (${contentType || 'unknown'}).`,
        };
      }

      const arrayBuffer = await response.arrayBuffer();
      const maxBytes = 1_500_000;
      const sliced = arrayBuffer.byteLength > maxBytes ? arrayBuffer.slice(0, maxBytes) : arrayBuffer;
      const html = new TextDecoder('utf-8', { fatal: false }).decode(sliced);
      const article = extractArticleContentFromHtml(html, 12000);

      if (article.textContent.length < 120) {
        return {
          finalUrl: currentUrl,
          fetchNote: 'Target page returned minimal readable text (possibly JavaScript-rendered or paywalled).',
        };
      }

      return { finalUrl: currentUrl, article };
    } catch (err) {
      return {
        finalUrl: currentUrl,
        fetchNote: err instanceof Error ? err.message : 'Direct fetch failed.',
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  return { finalUrl: currentUrl, fetchNote: 'Exceeded maximum safe redirect limit.' };
}

interface Stage1ImageExtraction {
  extractedClaims: string[];
  entities: ExtractedEntities;
  contextSummary: string;
  searchQueries: string[];
  imageFindings: ImageAnalysisFindings;
}

interface Stage45Synthesis {
  extractedClaims: string[];
  entities: ExtractedEntities;
  contextSummary: string;
  verdict: Verdict;
  confidenceLevel: ConfidenceLevel;
  confidencePercentage: number;
  summaryExplanation: string;
  supportingEvidence: EvidenceItem[];
  contradictingEvidence: EvidenceItem[];
  missingEvidence: string[];
  sources: Array<{
    title: string;
    url: string;
    publishedAt: string;
    publisher: string;
    relevanceNote: string;
  }>;
}

const imageExtractionSchema = {
  type: 'object',
  properties: {
    extractedClaims: {
      type: 'array',
      items: { type: 'string' },
    },
    entities: {
      type: 'object',
      properties: {
        names: { type: 'array', items: { type: 'string' } },
        organizations: { type: 'array', items: { type: 'string' } },
        locations: { type: 'array', items: { type: 'string' } },
        dates: { type: 'array', items: { type: 'string' } },
      },
      required: ['names', 'organizations', 'locations', 'dates'],
    },
    contextSummary: { type: 'string' },
    searchQueries: { type: 'array', items: { type: 'string' } },
    imageFindings: {
      type: 'object',
      properties: {
        ocrText: { type: 'string' },
        subjectAndContext: { type: 'string' },
        visualConsistencyNotes: { type: 'string' },
        manipulationIndicators: { type: 'string' },
        technicalVerificationNote: { type: 'string' },
      },
      required: [
        'ocrText',
        'subjectAndContext',
        'visualConsistencyNotes',
        'manipulationIndicators',
        'technicalVerificationNote',
      ],
    },
  },
  required: ['extractedClaims', 'entities', 'contextSummary', 'searchQueries', 'imageFindings'],
};

const synthesisSchema = {
  type: 'object',
  properties: {
    extractedClaims: {
      type: 'array',
      items: { type: 'string' },
      description: 'Specific, checkable factual claims extracted from the submitted material.',
    },
    entities: {
      type: 'object',
      properties: {
        names: { type: 'array', items: { type: 'string' } },
        organizations: { type: 'array', items: { type: 'string' } },
        locations: { type: 'array', items: { type: 'string' } },
        dates: { type: 'array', items: { type: 'string' } },
      },
      required: ['names', 'organizations', 'locations', 'dates'],
    },
    contextSummary: {
      type: 'string',
      description: 'Context analysis covering event, timeline, location, and any framing issues.',
    },
    verdict: {
      type: 'string',
      enum: ['TRUE', 'FALSE', 'MISLEADING', 'UNVERIFIED'],
    },
    confidenceLevel: {
      type: 'string',
      enum: ['High', 'Moderate', 'Low'],
    },
    confidencePercentage: {
      type: 'number',
    },
    summaryExplanation: {
      type: 'string',
    },
    supportingEvidence: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string' },
          finding: { type: 'string' },
          sourceTitle: { type: 'string' },
          sourceUrl: { type: 'string' },
          publishedAt: { type: 'string' },
        },
        required: ['claim', 'finding', 'sourceTitle', 'sourceUrl', 'publishedAt'],
      },
    },
    contradictingEvidence: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string' },
          finding: { type: 'string' },
          sourceTitle: { type: 'string' },
          sourceUrl: { type: 'string' },
          publishedAt: { type: 'string' },
        },
        required: ['claim', 'finding', 'sourceTitle', 'sourceUrl', 'publishedAt'],
      },
    },
    missingEvidence: {
      type: 'array',
      items: { type: 'string' },
    },
    sources: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          url: { type: 'string' },
          publishedAt: { type: 'string' },
          publisher: { type: 'string' },
          relevanceNote: { type: 'string' },
        },
        required: ['title', 'url', 'publishedAt', 'publisher', 'relevanceNote'],
      },
    },
  },
  required: [
    'extractedClaims',
    'entities',
    'contextSummary',
    'verdict',
    'confidenceLevel',
    'confidencePercentage',
    'summaryExplanation',
    'supportingEvidence',
    'contradictingEvidence',
    'missingEvidence',
    'sources',
  ],
};

function mapGeminiApiError(err: unknown): VerificationError {
  if (err instanceof VerificationError) return err;

  const statusCode =
    typeof err === 'object' && err !== null && 'statusCode' in err
      ? Number((err as { statusCode?: unknown }).statusCode)
      : undefined;
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied')
  ) {
    return new VerificationError(
      'GEMINI_AUTH_ERROR',
      'Gemini API authentication failed. Please verify the GEMINI_API_KEY configured in Settings > Secrets.',
      502,
    );
  }

  if (
    statusCode === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('too_many_requests') ||
    lower.includes('exceeded your current quota') ||
    lower.includes('rate-limit')
  ) {
    return new VerificationError(
      'GEMINI_RATE_LIMIT',
      'Gemini API rate limit or Search Grounding quota was exceeded for the active API key. Wait briefly and retry, or select a billing-enabled API key in Settings > Secrets.',
      429,
    );
  }

  return new VerificationError(
    'VERIFICATION_FAILED',
    `Verification engine error: ${message}`,
    502,
  );
}

export async function runVerificationPipeline(
  payload: VerifyRequestPayload,
  onProgress?: (event: VerificationProgressEvent) => void,
): Promise<VerificationReport> {
  const ai = getAiClient();
  const reportId = crypto.randomUUID();

  let submittedInputDisplay = '';
  let normalizedUrl: string | undefined;
  let normalizedImageMime: string | undefined;
  let cleanImageBase64: string | undefined;

  if (payload.inputType === 'text') {
    const check = validateTextClaimInput(payload.text || '');
    if (!check.valid || !check.normalized) {
      throw new VerificationError('INVALID_TEXT_INPUT', check.error || 'Invalid text claim.', 400);
    }
    submittedInputDisplay = check.normalized;
  } else if (payload.inputType === 'url') {
    const check = validateClientUrlInput(payload.url || '');
    if (!check.valid || !check.normalized) {
      throw new VerificationError('INVALID_URL_INPUT', check.error || 'Invalid URL.', 400);
    }
    normalizedUrl = check.normalized;
    submittedInputDisplay = normalizedUrl;
  } else if (payload.inputType === 'image') {
    const rawMime = (payload.imageMimeType || '').toLowerCase();
    const mime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(mime as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
      throw new VerificationError(
        'INVALID_IMAGE_TYPE',
        'Unsupported image format. Upload a JPG, JPEG, PNG, or WEBP image.',
        400,
      );
    }
    const rawBase64 = (payload.imageBase64 || '').replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
    if (!rawBase64) {
      throw new VerificationError('EMPTY_IMAGE', 'No image data was provided.', 400);
    }
    const approxBytes = Math.floor((rawBase64.length * 3) / 4);
    if (approxBytes > MAX_IMAGE_BYTES) {
      throw new VerificationError('IMAGE_TOO_LARGE', 'Uploaded image exceeds the 6 MB limit.', 400);
    }
    normalizedImageMime = mime;
    cleanImageBase64 = rawBase64;
    submittedInputDisplay = payload.imageContextNote?.trim()
      ? `${payload.imageFileName || 'Uploaded image'} — Context: ${payload.imageContextNote.trim()}`
      : payload.imageFileName || 'Uploaded image for visual & claim verification';
  } else {
    throw new VerificationError('INVALID_INPUT_TYPE', 'Input type must be text, url, or image.', 400);
  }

  try {
    // Stage 1: Content Extraction
    onProgress?.({
      type: 'progress',
      stage: 1,
      stageLabel: 'Content Extraction',
      detail:
        payload.inputType === 'url'
          ? 'Validating URL safety and extracting article content...'
          : payload.inputType === 'image'
            ? 'Extracting visible text (OCR) and inspecting visual elements...'
            : 'Preparing claim for entity extraction and evidence search...',
    });

    let preparedMaterial = '';
    let imageExtraction: Stage1ImageExtraction | undefined;

    if (payload.inputType === 'url' && normalizedUrl) {
      const fetched = await fetchPublicArticleSafely(normalizedUrl);
      normalizedUrl = fetched.finalUrl;
      submittedInputDisplay = fetched.finalUrl;

      if (fetched.article) {
        preparedMaterial = [
          `Submitted Article URL: ${fetched.finalUrl}`,
          `Extracted Title: ${fetched.article.title || 'Not specified'}`,
          `Meta Description: ${fetched.article.description || 'Not specified'}`,
          `Published Date Metadata: ${fetched.article.publishedTime || 'Not specified'}`,
          `Extracted Article Body:\n${fetched.article.textContent}`,
        ].join('\n\n');
      } else {
        const urlCtxInteraction = await withTimeout(
          ai.interactions.create(
            {
              model: DEFAULT_GEMINI_MODEL,
              input: `Retrieve and summarize the factual claims, headline, author/publisher, publication date, and key text from this public URL: ${fetched.finalUrl}`,
              tools: [{ type: 'url_context' }],
              stream: false,
              store: false,
            },
            { maxRetries: 0 },
          ),
          22000,
          'URL context extraction',
        );
        const urlCtxText = urlCtxInteraction.output_text?.trim() || '';
        if (!urlCtxText || urlCtxText.length < 40) {
          throw new VerificationError(
            'URL_UNREACHABLE',
            `Could not retrieve readable article content from ${fetched.finalUrl}. (${fetched.fetchNote || 'Access restricted by target site.'}) Try pasting the article headline or text directly.`,
            422,
          );
        }
        preparedMaterial = `Submitted Article URL: ${fetched.finalUrl}\n\nRetrieved Page Summary:\n${urlCtxText}`;
      }
    } else if (payload.inputType === 'image' && cleanImageBase64 && normalizedImageMime) {
      const contextInstruction = payload.imageContextNote?.trim()
        ? `User-provided context/claim accompanying this image: "${payload.imageContextNote.trim()}"`
        : 'No additional user caption was provided.';

      const imgInteraction = await withTimeout(
        ai.interactions.create(
          {
            model: DEFAULT_GEMINI_MODEL,
            system_instruction:
              'You are a multimodal media analyst. Extract visible text (OCR), identify apparent subject/context, check visual consistency, and note potential manipulation indicators while explicitly distinguishing visual observation from technical/forensic proof.',
            input: [
              {
                type: 'image',
                mime_type: normalizedImageMime,
                data: cleanImageBase64,
              },
              {
                type: 'text',
                text: `${contextInstruction}\nExtract OCR text, factual claims, entities, context summary, visual anomalies, and 2-3 targeted search queries to verify the image or its claimed event.`,
              },
            ],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: imageExtractionSchema,
            },
            stream: false,
            store: false,
          },
          { maxRetries: 0 },
        ),
        25000,
        'Image OCR and visual inspection',
      );

      const rawImgJson = imgInteraction.output_text?.trim();
      if (!rawImgJson) {
        throw new VerificationError('IMAGE_ANALYSIS_FAILED', 'Image inspection returned an empty response.', 502);
      }
      imageExtraction = JSON.parse(rawImgJson) as Stage1ImageExtraction;
      preparedMaterial = [
        `Submitted Image: ${submittedInputDisplay}`,
        `Extracted Visible Text (OCR): ${imageExtraction.imageFindings.ocrText}`,
        `Apparent Subject & Context: ${imageExtraction.imageFindings.subjectAndContext}`,
        `Extracted Claims:\n${imageExtraction.extractedClaims.map((c, i) => `${i + 1}. ${c}`).join('\n')}`,
        `Suggested Search Queries: ${imageExtraction.searchQueries.join(' | ')}`,
      ].join('\n\n');
    } else {
      preparedMaterial = `Submitted Text / Claim:\n"""\n${submittedInputDisplay}\n"""`;
    }

    // Stage 2 & 3: Context Analysis + Live Search Evidence Retrieval
    onProgress?.({
      type: 'progress',
      stage: 2,
      stageLabel: 'Context Analysis',
      detail: 'Analyzing event timeline, entities, and framing...',
    });

    onProgress?.({
      type: 'progress',
      stage: 3,
      stageLabel: 'Evidence Retrieval',
      detail: 'Querying live search for official records and credible news sources...',
    });

    const groundingPrompt = [
      'Investigate the submitted material below using Google Search.',
      '1. Isolate the specific factual claims, names, organizations, locations, and dates.',
      '2. Analyze the timeline and context (check if an older event, quote, or image is being used out of context).',
      '3. Search reliable external sources prioritizing official government websites, election authorities, academic/scientific institutions, and established news organizations or fact-checkers.',
      '4. Summarize supporting evidence, contradicting evidence, and exact publication dates wherever stated.',
      '',
      preparedMaterial,
    ].join('\n');

    const searchInteraction = await withTimeout(
      ai.interactions.create(
        {
          model: DEFAULT_GEMINI_MODEL,
          system_instruction:
            'You are an investigative fact-checker. Retrieve reliable external evidence using Google Search, noting publication dates and source publishers accurately.',
          input: groundingPrompt,
          tools: [{ type: 'google_search' }],
          stream: false,
          store: false,
        },
        { maxRetries: 0 },
      ),
      28000,
      'Live search evidence retrieval',
    );

    const groundedText = searchInteraction.output_text?.trim() || 'No grounded search summary returned.';
    const verifiedCitations: GroundedCitation[] = extractGroundedCitationsFromSteps(searchInteraction.steps);

    // Stage 4 & 5: Cross-Verification & Verdict Synthesis
    onProgress?.({
      type: 'progress',
      stage: 4,
      stageLabel: 'Cross-Verification',
      detail: 'Comparing claims against retrieved citations and separating contradictions...',
    });

    const citationListText =
      verifiedCitations.length > 0
        ? verifiedCitations.map((c, idx) => `[${idx + 1}] Title: ${c.title} | URL: ${c.url}`).join('\n')
        : 'NO EXTERNAL WEB CITATIONS WERE RETRIEVED.';

    onProgress?.({
      type: 'progress',
      stage: 5,
      stageLabel: 'Verdict Generation',
      detail: 'Generating structured verification report and confidence indicator...',
    });

    const synthesisPrompt = [
      'Perform Stage 4 (Cross-Verification) and Stage 5 (Verdict Generation) strictly from the evidence below.',
      '',
      `Submission Type: ${payload.inputType}`,
      preparedMaterial,
      '',
      `Retrieved Grounded Evidence:\n${groundedText}`,
      '',
      `VERIFIED GROUNDED SOURCE URLS (ONLY CITE URLS FROM THIS EXACT LIST — NEVER FABRICATE OR ALTER A URL):\n${citationListText}`,
      '',
      'VERDICT CLASSIFICATION RULES:',
      '- TRUE: Supported by credible, independent evidence.',
      '- FALSE: Directly contradicted by reliable authoritative evidence.',
      '- MISLEADING: Contains factual inaccuracies or uses genuine material/outdated events in a misleading context.',
      '- UNVERIFIED: Insufficient reliable evidence retrieved to establish the claim. NEVER force TRUE/FALSE when evidence is missing.',
      '- If publication date is not explicitly stated in retrieved evidence, write "Date not specified".',
      '- For sources and evidence items: ONLY use URLs from VERIFIED GROUNDED SOURCE URLS above (or "" if none matches).',
    ].join('\n');

    const synthesisInteraction = await withTimeout(
      ai.interactions.create(
        {
          model: DEFAULT_GEMINI_MODEL,
          system_instruction:
            'You are the lead fact-verification editor. Produce an impartial, rigorously cited JSON verification report. Never fabricate sources, URLs, or publication dates.',
          input: synthesisPrompt,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: synthesisSchema,
          },
          stream: false,
          store: false,
        },
        { maxRetries: 0 },
      ),
      25000,
      'Verdict synthesis',
    );

    const synthesisRaw = synthesisInteraction.output_text?.trim();
    if (!synthesisRaw) {
      throw new VerificationError('SYNTHESIS_FAILED', 'Verdict synthesis returned an empty response.', 502);
    }
    const synthesis = JSON.parse(synthesisRaw) as Stage45Synthesis;

    const allowedUrls = new Set(verifiedCitations.map((c) => c.url));
    const sanitizeEvidenceUrl = (url: string) => (allowedUrls.has(url) ? url : '');
    const finalSources = reconcileGroundedSources(synthesis.sources ?? [], verifiedCitations);

    const validVerdicts: Verdict[] = ['TRUE', 'FALSE', 'MISLEADING', 'UNVERIFIED'];
    const safeVerdict: Verdict = validVerdicts.includes(synthesis.verdict) ? synthesis.verdict : 'UNVERIFIED';

    const adjustedConfidence =
      finalSources.length === 0 && safeVerdict === 'UNVERIFIED'
        ? Math.min(synthesis.confidencePercentage ?? 35, 45)
        : Math.max(5, Math.min(99, Math.round(synthesis.confidencePercentage ?? 50)));

    const report: VerificationReport = {
      id: reportId,
      inputType: payload.inputType,
      submittedInput: submittedInputDisplay,
      ...(normalizedUrl ? { sourceUrl: normalizedUrl } : {}),
      ...(normalizedImageMime ? { imageMimeType: normalizedImageMime } : {}),
      verdict: safeVerdict,
      confidenceLevel:
        synthesis.confidenceLevel ||
        (adjustedConfidence >= 75 ? 'High' : adjustedConfidence >= 45 ? 'Moderate' : 'Low'),
      confidencePercentage: adjustedConfidence,
      summaryExplanation: synthesis.summaryExplanation,
      contextSummary: imageExtraction?.contextSummary || synthesis.contextSummary,
      extractedClaims:
        synthesis.extractedClaims?.length
          ? synthesis.extractedClaims
          : imageExtraction?.extractedClaims ?? [],
      entities: {
        names: synthesis.entities?.names ?? imageExtraction?.entities?.names ?? [],
        organizations:
          synthesis.entities?.organizations ?? imageExtraction?.entities?.organizations ?? [],
        locations: synthesis.entities?.locations ?? imageExtraction?.entities?.locations ?? [],
        dates: synthesis.entities?.dates ?? imageExtraction?.entities?.dates ?? [],
      },
      supportingEvidence: (synthesis.supportingEvidence ?? []).map((item) => ({
        ...item,
        sourceUrl: sanitizeEvidenceUrl(item.sourceUrl),
        publishedAt: item.publishedAt || 'Date not specified',
      })),
      contradictingEvidence: (synthesis.contradictingEvidence ?? []).map((item) => ({
        ...item,
        sourceUrl: sanitizeEvidenceUrl(item.sourceUrl),
        publishedAt: item.publishedAt || 'Date not specified',
      })),
      missingEvidence: synthesis.missingEvidence ?? [],
      sources: finalSources,
      ...(payload.inputType === 'image' && imageExtraction?.imageFindings
        ? {
            imageFindings: {
              ...imageExtraction.imageFindings,
              technicalVerificationNote:
                imageExtraction.imageFindings.technicalVerificationNote ||
                'Visual inspection identifies apparent cues only; forensic verification requires original file metadata (EXIF/C2PA) or confirmed provenance.',
            },
          }
        : {}),
      verifiedAt: new Date().toISOString(),
    };

    return report;
  } catch (err) {
    throw mapGeminiApiError(err);
  }
}
