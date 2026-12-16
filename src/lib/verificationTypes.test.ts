import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIRESTORE_LIMITS,
  computeVerificationStats,
  sanitizeReportForFirestore,
  validateClientUrlInput,
  validateImageMeta,
  validateTextClaimInput,
  type VerificationReport,
} from './verificationTypes';

test('computeVerificationStats aggregates counts and deduplicates grounded source URLs', () => {
  const empty = computeVerificationStats([]);
  assert.deepEqual(empty, {
    totalReports: 0,
    verifiedTrue: 0,
    flaggedFalseOrMisleading: 0,
    unverifiedCount: 0,
    totalGroundedSources: 0,
    averageConfidence: 0,
  });

  const base: Omit<VerificationReport, 'id' | 'verdict' | 'confidencePercentage' | 'sources'> = {
    inputType: 'text',
    submittedInput: 'Sample claim',
    confidenceLevel: 'High',
    summaryExplanation: 'Summary',
    contextSummary: 'Context',
    extractedClaims: [],
    entities: { names: [], organizations: [], locations: [], dates: [] },
    supportingEvidence: [],
    contradictingEvidence: [],
    missingEvidence: [],
    verifiedAt: '2026-12-16T10:00:00.000Z',
  };

  const stats = computeVerificationStats([
    {
      ...base,
      id: '1',
      verdict: 'TRUE',
      confidencePercentage: 90,
      sources: [{ title: 'A', url: 'https://reuters.com/1', publishedAt: '2026-12-01' }],
    },
    {
      ...base,
      id: '2',
      verdict: 'MISLEADING',
      confidencePercentage: 70,
      sources: [
        { title: 'A', url: 'https://reuters.com/1', publishedAt: '2026-12-01' },
        { title: 'B', url: 'https://apnews.com/2', publishedAt: '2026-12-02' },
      ],
    },
  ]);

  assert.equal(stats.totalReports, 2);
  assert.equal(stats.verifiedTrue, 1);
  assert.equal(stats.flaggedFalseOrMisleading, 1);
  assert.equal(stats.totalGroundedSources, 2);
  assert.equal(stats.averageConfidence, 80);
});

test('validateTextClaimInput rejects empty or too-short claims and accepts valid claims', () => {
  assert.equal(validateTextClaimInput('').valid, false);
  assert.equal(validateTextClaimInput('short').valid, false);
  assert.equal(validateTextClaimInput('   ').valid, false);

  const valid = validateTextClaimInput('  NASA confirmed water ice exists in permanently shadowed lunar craters.  ');
  assert.equal(valid.valid, true);
  assert.equal(valid.normalized, 'NASA confirmed water ice exists in permanently shadowed lunar craters.');
});

test('validateClientUrlInput rejects invalid schemes and malformed URLs', () => {
  assert.equal(validateClientUrlInput('').valid, false);
  assert.equal(validateClientUrlInput('not-a-url').valid, false);
  assert.equal(validateClientUrlInput('ftp://example.com/news').valid, false);
  assert.equal(validateClientUrlInput('javascript:alert(1)').valid, false);

  const ok = validateClientUrlInput('https://www.reuters.com/world/');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, 'https://www.reuters.com/world/');
});

test('validateImageMeta enforces JPG, PNG, WEBP and 6MB size cap', () => {
  assert.equal(validateImageMeta('image/jpeg', 1024).valid, true);
  assert.equal(validateImageMeta('image/jpg', 1024).valid, true);
  assert.equal(validateImageMeta('image/png', 1024).valid, true);
  assert.equal(validateImageMeta('image/webp', 1024).valid, true);

  assert.equal(validateImageMeta('image/gif', 1024).valid, false);
  assert.equal(validateImageMeta('application/pdf', 1024).valid, false);
  assert.equal(validateImageMeta('image/png', 0).valid, false);
  assert.equal(validateImageMeta('image/png', 7 * 1024 * 1024).valid, false);
});

test('sanitizeReportForFirestore enforces blueprint boundaries and strips unsafe URLs', () => {
  const longText = 'x'.repeat(9500);
  const report: VerificationReport = {
    id: 'rep-1',
    inputType: 'url',
    submittedInput: longText,
    sourceUrl: 'https://example.org/article',
    verdict: 'MISLEADING',
    confidenceLevel: 'Moderate',
    confidencePercentage: 142,
    summaryExplanation: longText,
    contextSummary: 'Context summary',
    extractedClaims: Array.from({ length: 30 }, (_, i) => `Claim ${i + 1}`),
    entities: {
      names: ['Person A'],
      organizations: ['Org B'],
      locations: ['City C'],
      dates: ['2026-01-01'],
    },
    supportingEvidence: [],
    contradictingEvidence: [
      {
        claim: 'Claim 1',
        finding: 'Contradicted',
        sourceTitle: 'Bad Link',
        sourceUrl: 'javascript:alert(1)',
        publishedAt: '2026-01-02',
      },
    ],
    missingEvidence: [],
    sources: [
      { title: 'Valid', url: 'https://reuters.com/a', publishedAt: '2026-01-02' },
      { title: 'Invalid', url: 'ftp://bad.example/a', publishedAt: '2026-01-02' },
    ],
    verifiedAt: '2026-12-16T10:00:00.000Z',
  };

  const sanitized = sanitizeReportForFirestore(report, 'user_123') as Record<string, unknown>;
  assert.equal(sanitized.ownerId, 'user_123');
  assert.equal(sanitized.confidencePercentage, 100);
  assert.equal((sanitized.submittedInput as string).length, FIRESTORE_LIMITS.SUBMITTED_INPUT_MAX_LENGTH);
  assert.equal((sanitized.extractedClaims as string[]).length, FIRESTORE_LIMITS.MAX_LIST_ITEMS);
  assert.equal((sanitized.sources as unknown[]).length, 1);
  assert.equal((sanitized.contradictingEvidence as Array<{ sourceUrl: string }>)[0].sourceUrl, '');
});
