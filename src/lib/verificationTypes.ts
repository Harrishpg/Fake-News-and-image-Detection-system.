export type InputType = 'text' | 'url' | 'image';

export type Verdict = 'TRUE' | 'FALSE' | 'MISLEADING' | 'UNVERIFIED';

export type ConfidenceLevel = 'High' | 'Moderate' | 'Low';

export interface EvidenceItem {
  claim: string;
  finding: string;
  sourceTitle: string;
  sourceUrl: string;
  publishedAt: string;
}

export interface GroundedSource {
  title: string;
  url: string;
  publishedAt: string;
  publisher?: string;
  relevanceNote?: string;
}

export interface ExtractedEntities {
  names: string[];
  organizations: string[];
  locations: string[];
  dates: string[];
}

export interface ImageAnalysisFindings {
  ocrText: string;
  subjectAndContext: string;
  visualConsistencyNotes: string;
  manipulationIndicators: string;
  technicalVerificationNote: string;
}

export interface VerificationReport {
  id: string;
  inputType: InputType;
  submittedInput: string;
  sourceUrl?: string;
  imageMimeType?: string;
  verdict: Verdict;
  confidenceLevel: ConfidenceLevel;
  confidencePercentage: number;
  summaryExplanation: string;
  contextSummary: string;
  extractedClaims: string[];
  entities: ExtractedEntities;
  supportingEvidence: EvidenceItem[];
  contradictingEvidence: EvidenceItem[];
  missingEvidence: string[];
  sources: GroundedSource[];
  imageFindings?: ImageAnalysisFindings;
  verifiedAt: string;
  ownerId?: string;
}

export interface VerificationProgressEvent {
  type: 'progress' | 'complete' | 'error';
  stage?: 1 | 2 | 3 | 4 | 5;
  stageLabel?: string;
  detail?: string;
  report?: VerificationReport;
  error?: {
    code: string;
    message: string;
  };
}

export const FIRESTORE_LIMITS = {
  OWNER_ID_MAX_LENGTH: 128,
  OWNER_ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  SUBMITTED_INPUT_MIN_LENGTH: 1,
  SUBMITTED_INPUT_MAX_LENGTH: 8000,
  SOURCE_URL_MAX_LENGTH: 2000,
  IMAGE_MIME_TYPE_MAX_LENGTH: 64,
  SUMMARY_EXPLANATION_MAX_LENGTH: 8000,
  CONTEXT_SUMMARY_MAX_LENGTH: 4000,
  IMAGE_FIELD_MAX_LENGTH: 4000,
  IMAGE_TECH_NOTE_MAX_LENGTH: 2000,
  VERIFIED_AT_MAX_LENGTH: 64,
  MAX_LIST_ITEMS: 20,
  MAX_SOURCES: 25,
} as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB

export const VERDICT_META: Record<
  Verdict,
  {
    label: string;
    shortDescription: string;
    tone: 'emerald' | 'crimson' | 'amber' | 'slate';
  }
> = {
  TRUE: {
    label: 'TRUE',
    shortDescription: 'Supported by credible, independent evidence.',
    tone: 'emerald',
  },
  FALSE: {
    label: 'FALSE',
    shortDescription: 'Directly contradicted by reliable, authoritative evidence.',
    tone: 'crimson',
  },
  MISLEADING: {
    label: 'MISLEADING',
    shortDescription: 'Contains inaccuracies or presents genuine material out of context.',
    tone: 'amber',
  },
  UNVERIFIED: {
    label: 'UNVERIFIED',
    shortDescription: 'Insufficient reliable evidence available to establish the claim.',
    tone: 'slate',
  },
};

export function truncateString(value: string, maxLength: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLength - 3))}...`;
}

export function validateTextClaimInput(text: string): { valid: boolean; error?: string; normalized?: string } {
  const trimmed = text.trim();
  if (trimmed.length < 8) {
    return {
      valid: false,
      error: 'Please enter at least 8 characters describing a headline, article excerpt, or factual claim.',
    };
  }
  if (trimmed.length > FIRESTORE_LIMITS.SUBMITTED_INPUT_MAX_LENGTH) {
    return {
      valid: false,
      error: `Text submission exceeds the ${FIRESTORE_LIMITS.SUBMITTED_INPUT_MAX_LENGTH.toLocaleString()} character limit.`,
    };
  }
  return { valid: true, normalized: trimmed };
}

export function validateClientUrlInput(rawUrl: string): { valid: boolean; error?: string; normalized?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter an article URL to investigate.' };
  }
  if (trimmed.length > FIRESTORE_LIMITS.SOURCE_URL_MAX_LENGTH) {
    return {
      valid: false,
      error: `URL must be ${FIRESTORE_LIMITS.SOURCE_URL_MAX_LENGTH} characters or fewer.`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Enter a valid web address starting with https:// or http:// (for example, https://www.reuters.com/...).',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      error: 'Only public http:// and https:// URLs are supported.',
    };
  }

  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return {
      valid: false,
      error: 'Enter a complete public domain URL.',
    };
  }

  return { valid: true, normalized: parsed.toString() };
}

export function validateImageMeta(mimeType: string, sizeBytes: number): { valid: boolean; error?: string } {
  const normalizedMime = mimeType.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeType.toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(normalizedMime as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: 'Unsupported image format. Upload a JPG, JPEG, PNG, or WEBP file.',
    };
  }
  if (sizeBytes <= 0) {
    return {
      valid: false,
      error: 'The selected image file appears to be empty.',
    };
  }
  if (sizeBytes > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'Image size exceeds the 6 MB limit. Please upload a smaller image or screenshot.',
    };
  }
  return { valid: true };
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeReportForFirestore(
  report: VerificationReport,
  ownerId: string,
): Record<string, unknown> {
  const cleanStringList = (items: string[] | undefined, maxLen = 500): string[] =>
    (items ?? [])
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, FIRESTORE_LIMITS.MAX_LIST_ITEMS)
      .map((item) => truncateString(item, maxLen));

  const cleanEvidenceList = (items: EvidenceItem[] | undefined): EvidenceItem[] =>
    (items ?? [])
      .filter((item) => item && typeof item.finding === 'string')
      .slice(0, FIRESTORE_LIMITS.MAX_LIST_ITEMS)
      .map((item) => ({
        claim: truncateString(item.claim || '', 500),
        finding: truncateString(item.finding || '', 1200),
        sourceTitle: truncateString(item.sourceTitle || 'Source', 200),
        sourceUrl: isSafeHttpUrl(item.sourceUrl) ? truncateString(item.sourceUrl, 2000) : '',
        publishedAt: truncateString(item.publishedAt || 'Date not specified', 64),
      }));

  const cleanSources = (items: GroundedSource[] | undefined): GroundedSource[] =>
    (items ?? [])
      .filter((item) => item && isSafeHttpUrl(item.url))
      .slice(0, FIRESTORE_LIMITS.MAX_SOURCES)
      .map((item) => ({
        title: truncateString(item.title || item.url, 250),
        url: truncateString(item.url, 2000),
        publishedAt: truncateString(item.publishedAt || 'Date not specified', 64),
        ...(item.publisher ? { publisher: truncateString(item.publisher, 120) } : {}),
        ...(item.relevanceNote ? { relevanceNote: truncateString(item.relevanceNote, 400) } : {}),
      }));

  const payload: Record<string, unknown> = {
    ownerId: truncateString(ownerId, FIRESTORE_LIMITS.OWNER_ID_MAX_LENGTH),
    inputType: report.inputType,
    submittedInput: truncateString(
      report.submittedInput || 'Submitted material',
      FIRESTORE_LIMITS.SUBMITTED_INPUT_MAX_LENGTH,
    ),
    verdict: report.verdict,
    confidenceLevel: report.confidenceLevel,
    confidencePercentage: Math.max(0, Math.min(100, Math.round(report.confidencePercentage))),
    summaryExplanation: truncateString(
      report.summaryExplanation || '',
      FIRESTORE_LIMITS.SUMMARY_EXPLANATION_MAX_LENGTH,
    ),
    contextSummary: truncateString(
      report.contextSummary || '',
      FIRESTORE_LIMITS.CONTEXT_SUMMARY_MAX_LENGTH,
    ),
    extractedClaims: cleanStringList(report.extractedClaims, 600),
    entities: {
      names: cleanStringList(report.entities?.names, 120),
      organizations: cleanStringList(report.entities?.organizations, 120),
      locations: cleanStringList(report.entities?.locations, 120),
      dates: cleanStringList(report.entities?.dates, 120),
    },
    supportingEvidence: cleanEvidenceList(report.supportingEvidence),
    contradictingEvidence: cleanEvidenceList(report.contradictingEvidence),
    missingEvidence: cleanStringList(report.missingEvidence, 600),
    sources: cleanSources(report.sources),
    verifiedAt: truncateString(report.verifiedAt || new Date().toISOString(), FIRESTORE_LIMITS.VERIFIED_AT_MAX_LENGTH),
  };

  if (report.sourceUrl && isSafeHttpUrl(report.sourceUrl)) {
    payload.sourceUrl = truncateString(report.sourceUrl, FIRESTORE_LIMITS.SOURCE_URL_MAX_LENGTH);
  }
  if (report.imageMimeType) {
    payload.imageMimeType = truncateString(report.imageMimeType, FIRESTORE_LIMITS.IMAGE_MIME_TYPE_MAX_LENGTH);
  }
  if (report.imageFindings) {
    payload.imageFindings = {
      ocrText: truncateString(report.imageFindings.ocrText || 'No visible text detected.', FIRESTORE_LIMITS.IMAGE_FIELD_MAX_LENGTH),
      subjectAndContext: truncateString(report.imageFindings.subjectAndContext || '', FIRESTORE_LIMITS.IMAGE_FIELD_MAX_LENGTH),
      visualConsistencyNotes: truncateString(report.imageFindings.visualConsistencyNotes || '', FIRESTORE_LIMITS.IMAGE_FIELD_MAX_LENGTH),
      manipulationIndicators: truncateString(report.imageFindings.manipulationIndicators || '', FIRESTORE_LIMITS.IMAGE_FIELD_MAX_LENGTH),
      technicalVerificationNote: truncateString(
        report.imageFindings.technicalVerificationNote ||
          'Visual inspection alone cannot confirm or rule out synthetic generation or digital editing without forensic file provenance.',
        FIRESTORE_LIMITS.IMAGE_TECH_NOTE_MAX_LENGTH,
      ),
    };
  }

  return payload;
}

export interface VerificationStats {
  totalReports: number;
  verifiedTrue: number;
  flaggedFalseOrMisleading: number;
  unverifiedCount: number;
  totalGroundedSources: number;
  averageConfidence: number;
}

export function computeVerificationStats(reports: VerificationReport[]): VerificationStats {
  if (!reports.length) {
    return {
      totalReports: 0,
      verifiedTrue: 0,
      flaggedFalseOrMisleading: 0,
      unverifiedCount: 0,
      totalGroundedSources: 0,
      averageConfidence: 0,
    };
  }

  let verifiedTrue = 0;
  let flaggedFalseOrMisleading = 0;
  let unverifiedCount = 0;
  let totalConfidence = 0;
  const uniqueUrls = new Set<string>();

  for (const report of reports) {
    if (report.verdict === 'TRUE') verifiedTrue += 1;
    else if (report.verdict === 'FALSE' || report.verdict === 'MISLEADING') {
      flaggedFalseOrMisleading += 1;
    } else {
      unverifiedCount += 1;
    }

    totalConfidence += Number.isFinite(report.confidencePercentage)
      ? report.confidencePercentage
      : 0;

    for (const src of report.sources ?? []) {
      if (src?.url) uniqueUrls.add(src.url);
    }
  }

  return {
    totalReports: reports.length,
    verifiedTrue,
    flaggedFalseOrMisleading,
    unverifiedCount,
    totalGroundedSources: uniqueUrls.size,
    averageConfidence: Math.round(totalConfidence / reports.length),
  };
}

