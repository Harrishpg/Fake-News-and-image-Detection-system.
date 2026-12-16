import React from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  HelpCircle,
  ImageIcon,
  Plus,
  XCircle,
} from 'lucide-react';
import {
  VERDICT_META,
  isSafeHttpUrl,
  type VerificationReport,
  type Verdict,
} from '../lib/verificationTypes';
import { BorderBeam } from './ui/BorderBeam';
import { NumberTicker } from './ui/NumberTicker';

interface VerificationReportViewProps {
  report: VerificationReport;
  imagePreviewDataUrl?: string;
  onStartNewVerification: () => void;
  onBackToDashboard: () => void;
}

function getVerdictStyles(verdict: Verdict) {
  switch (verdict) {
    case 'TRUE':
      return {
        container: 'bg-emerald-50/70 border-emerald-200 text-emerald-950',
        badgeText: 'text-emerald-800',
        barColor: 'bg-emerald-600',
        beamFrom: '#059669',
        beamTo: '#0891B2',
        Icon: CheckCircle2,
      };
    case 'FALSE':
      return {
        container: 'bg-rose-50/70 border-rose-200 text-rose-950',
        badgeText: 'text-rose-800',
        barColor: 'bg-rose-600',
        beamFrom: '#E11D48',
        beamTo: '#9F1239',
        Icon: XCircle,
      };
    case 'MISLEADING':
      return {
        container: 'bg-amber-50/70 border-amber-200 text-amber-950',
        badgeText: 'text-amber-800',
        barColor: 'bg-amber-600',
        beamFrom: '#D97706',
        beamTo: '#B45309',
        Icon: AlertCircle,
      };
    default:
      return {
        container: 'bg-slate-100 border-slate-300 text-slate-900',
        badgeText: 'text-slate-700',
        barColor: 'bg-slate-600',
        beamFrom: '#0891B2',
        beamTo: '#0B192C',
        Icon: HelpCircle,
      };
  }
}

export function VerificationReportView({
  report,
  imagePreviewDataUrl,
  onStartNewVerification,
  onBackToDashboard,
}: VerificationReportViewProps) {
  const verdictMeta = VERDICT_META[report.verdict];
  const styles = getVerdictStyles(report.verdict);
  const VerdictIcon = styles.Icon;

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `truthlens-report-${report.id.slice(0, 8)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50/70 py-10">
      <div className="max-w-5xl mx-auto px-6 space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#0B192C] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Workspace</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-slate-300 hover:text-[#0B192C] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={onStartNewVerification}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-medium hover:bg-[#132744] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start New Verification</span>
            </button>
          </div>
        </div>

        {/* Verdict & Confidence Header */}
        <section className={`relative overflow-hidden rounded-xl border p-6 sm:p-8 ${styles.container}`}>
          <BorderBeam colorFrom={styles.beamFrom} colorTo={styles.beamTo} durationSec={8} />
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-8">
              <div className="flex items-center gap-2.5 mb-2">
                <VerdictIcon className={`w-6 h-6 ${styles.badgeText}`} aria-hidden="true" />
                <span className={`font-mono text-2xl font-bold tracking-tight ${styles.badgeText}`}>
                  {verdictMeta.label}
                </span>
              </div>
              <p className="text-sm sm:text-base font-medium mb-3">{verdictMeta.shortDescription}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="uppercase font-mono">{report.inputType} submission</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Verified {new Date(report.verifiedAt).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="md:col-span-4 bg-white/90 rounded-lg border border-slate-200/80 p-4">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-xs font-medium text-slate-600">Confidence Indicator</span>
                <span className="font-mono text-sm font-semibold text-[#0B192C] tabular-nums">
                  {report.confidenceLevel} ·{' '}
                  <NumberTicker value={report.confidencePercentage} suffix="%" />
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full ${styles.barColor}`}
                  style={{ width: `${Math.max(5, Math.min(100, report.confidencePercentage))}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Report Evidence Metrics Strip */}
        <section
          aria-label="Report summary counts"
          className="grid grid-cols-2 sm:grid-cols-4 gap-4"
        >
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
            <p className="text-xs text-slate-500 mb-1">Extracted Claims</p>
            <p className="text-2xl font-bold text-[#0B192C]">
              <NumberTicker value={report.extractedClaims.length} />
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
            <p className="text-xs text-slate-500 mb-1">Supporting Findings</p>
            <p className="text-2xl font-bold text-emerald-700">
              <NumberTicker value={report.supportingEvidence.length} />
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
            <p className="text-xs text-slate-500 mb-1">Contradicting Findings</p>
            <p className="text-2xl font-bold text-rose-700">
              <NumberTicker value={report.contradictingEvidence.length} />
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
            <p className="text-xs text-slate-500 mb-1">Grounded Sources</p>
            <p className="text-2xl font-bold text-cyan-700">
              <NumberTicker value={report.sources.length} />
            </p>
          </div>
        </section>

        {/* Original Submitted Material */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="text-base font-semibold text-[#0B192C] mb-3">Original Submitted Material</h2>
          {imagePreviewDataUrl && (
            <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3 flex justify-center">
              <img
                src={imagePreviewDataUrl}
                alt="Uploaded image submitted for verification"
                className="max-h-72 w-auto object-contain rounded"
              />
            </div>
          )}
          <p className="text-sm sm:text-base text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
            {report.submittedInput}
          </p>
          {report.sourceUrl && isSafeHttpUrl(report.sourceUrl) && (
            <div className="mt-3">
              <a
                href={report.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-700 hover:underline break-all"
              >
                <span>Open Submitted URL</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          )}
        </section>

        {/* AI Explanation & Context Analysis */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-[#0B192C] mb-2">
              Investigation Summary &amp; Reasoning
            </h2>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {report.summaryExplanation}
            </p>
          </div>

          <div className="pt-6 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-sm font-semibold text-[#0B192C] mb-2">Context &amp; Timeline Analysis</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{report.contextSummary}</p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#0B192C] mb-2">Extracted Factual Claims</h3>
              {report.extractedClaims.length > 0 ? (
                <ul className="space-y-2 text-sm text-slate-700">
                  {report.extractedClaims.map((claim, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-xs text-cyan-700 mt-0.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{claim}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">No discrete sub-claims isolated.</p>
              )}
            </div>
          </div>

          {/* Extracted Entities */}
          <div className="pt-6 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <p className="font-semibold text-[#0B192C] mb-1">Names</p>
              <p className="text-slate-600 leading-relaxed">
                {report.entities.names.length > 0 ? report.entities.names.join(', ') : 'None detected'}
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#0B192C] mb-1">Organizations</p>
              <p className="text-slate-600 leading-relaxed">
                {report.entities.organizations.length > 0
                  ? report.entities.organizations.join(', ')
                  : 'None detected'}
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#0B192C] mb-1">Locations</p>
              <p className="text-slate-600 leading-relaxed">
                {report.entities.locations.length > 0
                  ? report.entities.locations.join(', ')
                  : 'None detected'}
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#0B192C] mb-1">Dates</p>
              <p className="text-slate-600 leading-relaxed">
                {report.entities.dates.length > 0 ? report.entities.dates.join(', ') : 'None detected'}
              </p>
            </div>
          </div>
        </section>

        {/* Image Analysis Findings (when applicable) */}
        {report.inputType === 'image' && report.imageFindings && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-2.5">
              <ImageIcon className="w-5 h-5 text-cyan-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#0B192C]">Image Analysis Findings</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div>
                <h3 className="font-semibold text-[#0B192C] mb-1.5">Extracted Visible Text (OCR)</h3>
                <p className="text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 whitespace-pre-wrap font-mono text-xs leading-relaxed">
                  {report.imageFindings.ocrText || 'No visible text detected.'}
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#0B192C] mb-1.5">Apparent Subject &amp; Context</h3>
                <p className="text-slate-600 leading-relaxed">
                  {report.imageFindings.subjectAndContext}
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#0B192C] mb-1.5">Visual Consistency Observations</h3>
                <p className="text-slate-600 leading-relaxed">
                  {report.imageFindings.visualConsistencyNotes}
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#0B192C] mb-1.5">
                  Potential Manipulation / AI-Generation Indicators
                </h3>
                <p className="text-slate-600 leading-relaxed">
                  {report.imageFindings.manipulationIndicators}
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 leading-relaxed">
              <span className="font-semibold text-[#0B192C]">Technical Verification Boundary: </span>
              {report.imageFindings.technicalVerificationNote}
            </div>
          </section>
        )}

        {/* Evidence Comparison: Supporting vs Contradicting vs Missing */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Supporting Evidence */}
          <div className="relative overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/35 p-6">
            <BorderBeam colorFrom="#059669" colorTo="#0891B2" durationSec={9} />
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                <h2 className="text-base font-semibold text-emerald-950">Supporting Evidence</h2>
              </div>
              {report.supportingEvidence.length === 0 ? (
                <p className="text-sm text-slate-600">
                  No credible supporting evidence was retrieved for the submitted claim.
                </p>
              ) : (
                <ul className="space-y-4">
                  {report.supportingEvidence.map((item, idx) => (
                    <li key={idx} className="bg-white rounded-lg border border-emerald-200/80 p-4">
                      <p className="text-xs font-semibold text-emerald-900 mb-1">{item.claim}</p>
                      <p className="text-sm text-slate-700 leading-relaxed mb-2">{item.finding}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{item.sourceTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{item.publishedAt}</span>
                        {item.sourceUrl && isSafeHttpUrl(item.sourceUrl) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <a
                              href={item.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-cyan-700 hover:underline font-medium"
                            >
                              <span>Source</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Contradicting Evidence */}
          <div className="relative overflow-hidden rounded-xl border border-rose-200 bg-rose-50/35 p-6">
            <BorderBeam colorFrom="#E11D48" colorTo="#9F1239" durationSec={9} />
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-4">
                <XCircle className="w-5 h-5 text-rose-700" aria-hidden="true" />
                <h2 className="text-base font-semibold text-rose-950">Contradicting Evidence</h2>
              </div>
            {report.contradictingEvidence.length === 0 ? (
              <p className="text-sm text-slate-600">
                No direct contradicting evidence was retrieved in the cited sources.
              </p>
            ) : (
              <ul className="space-y-4">
                {report.contradictingEvidence.map((item, idx) => (
                  <li key={idx} className="bg-white rounded-lg border border-rose-200/80 p-4">
                    <p className="text-xs font-semibold text-rose-900 mb-1">{item.claim}</p>
                    <p className="text-sm text-slate-700 leading-relaxed mb-2">{item.finding}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{item.sourceTitle}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.publishedAt}</span>
                      {item.sourceUrl && isSafeHttpUrl(item.sourceUrl) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-cyan-700 hover:underline font-medium"
                          >
                            <span>Source</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            </div>
          </div>
        </section>

        {/* Missing Evidence / Unresolved Gaps */}
        {report.missingEvidence.length > 0 && (
          <section className="rounded-xl border border-slate-200 bg-slate-100/70 p-6">
            <div className="flex items-center gap-2 mb-3">
              <HelpCircle className="w-5 h-5 text-slate-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#0B192C]">Missing Evidence &amp; Verification Gaps</h2>
            </div>
            <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
              {report.missingEvidence.map((gap, idx) => (
                <li key={idx}>{gap}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Grounded External Sources */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <h2 className="text-base font-semibold text-[#0B192C] mb-1">
            Retrieved External Sources
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Every external link below is reconciled directly from live search grounding citations retrieved during this check.
          </p>

          {report.sources.length === 0 ? (
            <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
              No verifiable external web citations were returned for this query.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {report.sources.map((src, idx) => (
                <div
                  key={`${src.url}-${idx}`}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <a
                      href={isSafeHttpUrl(src.url) ? src.url : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B192C] hover:text-cyan-700 hover:underline break-words"
                    >
                      <span>{src.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 text-cyan-700" aria-hidden="true" />
                    </a>
                    {src.relevanceNote && (
                      <p className="text-xs text-slate-600 mt-0.5">{src.relevanceNote}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
                    {src.publisher && <span>{src.publisher}</span>}
                    {src.publisher && <span aria-hidden="true">·</span>}
                    <span className="font-mono tabular-nums">{src.publishedAt}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
