import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Globe,
  HelpCircle,
  ImageIcon,
  Loader2,
  LogIn,
  LogOut,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatFirebaseAuthError } from '../lib/firebaseAuthErrors';
import {
  FIRESTORE_LIMITS,
  computeVerificationStats,
  validateClientUrlInput,
  validateImageMeta,
  validateTextClaimInput,
  type InputType,
  type VerificationProgressEvent,
  type VerificationReport,
  type Verdict,
} from '../lib/verificationTypes';
import { BentoCard, BentoGrid } from './ui/BentoGrid';
import { NumberTicker } from './ui/NumberTicker';
import { ShimmerButton } from './ui/ShimmerButton';

interface VerificationDashboardProps {
  activeTab: InputType;
  onTabChange: (tab: InputType) => void;
  geminiConfigured: boolean | null;
  user: User | null;
  authReady: boolean;
  history: VerificationReport[];
  historyLoading: boolean;
  historyError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onReportGenerated: (report: VerificationReport, previewDataUrl?: string) => void;
  onSelectReport: (report: VerificationReport) => void;
  onDeleteReport: (reportId: string) => Promise<void>;
}

const SAMPLE_CLAIMS = [
  {
    label: 'Example: NASA Lunar Water',
    text: 'NASA confirmed the presence of water molecules on the sunlit surface of the Moon using observations from the SOFIA airborne observatory.',
  },
  {
    label: 'Example: False Viral Claim',
    text: 'The World Health Organization officially banned all public Wi-Fi routers in Europe starting January 2026 due to acute radiation exposure.',
  },
];

const PIPELINE_STEPS: Array<{ stage: 1 | 2 | 3 | 4 | 5; label: string }> = [
  { stage: 1, label: 'Content Extraction' },
  { stage: 2, label: 'Context Analysis' },
  { stage: 3, label: 'Evidence Retrieval' },
  { stage: 4, label: 'Cross-Verification' },
  { stage: 5, label: 'Verdict Generation' },
];

function VerdictInlineLabel({ verdict }: { verdict: Verdict }) {
  if (verdict === 'TRUE') {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        TRUE
      </span>
    );
  }
  if (verdict === 'FALSE') {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-rose-700">
        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
        FALSE
      </span>
    );
  }
  if (verdict === 'MISLEADING') {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-amber-700">
        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
        MISLEADING
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-600">
      <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      UNVERIFIED
    </span>
  );
}

export function VerificationDashboard({
  activeTab,
  onTabChange,
  geminiConfigured,
  user,
  authReady,
  history,
  historyLoading,
  historyError,
  onSignIn,
  onSignOut,
  onReportGenerated,
  onSelectReport,
  onDeleteReport,
}: VerificationDashboardProps) {
  const [textClaim, setTextClaim] = useState('');
  const [articleUrl, setArticleUrl] = useState('');
  const [imageFile, setImageFile] = useState<{
    name: string;
    mimeType: string;
    sizeBytes: number;
    dataUrl: string;
  } | null>(null);
  const [imageContextNote, setImageContextNote] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [serviceError, setServiceError] = useState<{ code?: string; message: string } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentStage, setCurrentStage] = useState<number>(0);
  const [stageDetail, setStageDetail] = useState<string>('');

  const [historyFilter, setHistoryFilter] = useState<'ALL' | Verdict>('ALL');
  const [historySearch, setHistorySearch] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageSelect = (file: File | undefined) => {
    setValidationError(null);
    setServiceError(null);
    if (!file) return;

    const check = validateImageMeta(file.type, file.size);
    if (!check.valid) {
      setValidationError(check.error || 'Invalid image file.');
      return;
    }

    const normalizedMime = file.type.toLowerCase() === 'image/jpg' ? 'image/jpeg' : file.type.toLowerCase();
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageFile({
          name: file.name,
          mimeType: normalizedMime,
          sizeBytes: file.size,
          dataUrl: reader.result,
        });
      }
    };
    reader.onerror = () => {
      setValidationError('Unable to read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyse = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setServiceError(null);

    let payload: Record<string, unknown>;

    if (activeTab === 'text') {
      const check = validateTextClaimInput(textClaim);
      if (!check.valid || !check.normalized) {
        setValidationError(check.error || 'Enter a valid claim to analyse.');
        return;
      }
      payload = { inputType: 'text', text: check.normalized };
    } else if (activeTab === 'url') {
      const check = validateClientUrlInput(articleUrl);
      if (!check.valid || !check.normalized) {
        setValidationError(check.error || 'Enter a valid article URL.');
        return;
      }
      payload = { inputType: 'url', url: check.normalized };
    } else {
      if (!imageFile) {
        setValidationError('Upload a JPG, JPEG, PNG, or WEBP image before clicking Analyse.');
        return;
      }
      payload = {
        inputType: 'image',
        imageBase64: imageFile.dataUrl,
        imageMimeType: imageFile.mimeType,
        imageFileName: imageFile.name,
        imageContextNote: imageContextNote.trim(),
      };
    }

    setIsAnalyzing(true);
    setCurrentStage(1);
    setStageDetail('Starting verification pipeline...');

    try {
      const response = await fetch('/api/verify/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok && !response.headers.get('content-type')?.includes('text/event-stream')) {
        const errJson = (await response.json().catch(() => null)) as {
          error?: { code?: string; message?: string };
        } | null;
        throw new Error(errJson?.error?.message || `Verification request failed (HTTP ${response.status}).`);
      }

      if (!response.body) {
        throw new Error('Server response stream was unavailable.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let completedReport: VerificationReport | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';

        for (const chunk of lines) {
          const dataLine = chunk
            .split('\n')
            .find((line) => line.startsWith('data: '));
          if (!dataLine) continue;

          const event = JSON.parse(dataLine.slice(6)) as VerificationProgressEvent;
          if (event.type === 'progress') {
            if (event.stage) setCurrentStage(event.stage);
            if (event.detail) setStageDetail(event.detail);
          } else if (event.type === 'error') {
            setServiceError({
              code: event.error?.code,
              message: event.error?.message || 'Verification failed.',
            });
            setIsAnalyzing(false);
            return;
          } else if (event.type === 'complete' && event.report) {
            completedReport = event.report;
          }
        }
      }

      if (!completedReport) {
        throw new Error('Verification stream ended without returning a report.');
      }

      onReportGenerated(
        completedReport,
        activeTab === 'image' && imageFile ? imageFile.dataUrl : undefined,
      );
    } catch (err) {
      setServiceError({
        message: err instanceof Error ? err.message : 'Unable to reach verification service.',
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await onSignIn();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const filteredHistory = history.filter((item) => {
    if (historyFilter !== 'ALL' && item.verdict !== historyFilter) return false;
    if (historySearch.trim()) {
      const q = historySearch.toLowerCase();
      return (
        item.submittedInput.toLowerCase().includes(q) ||
        item.summaryExplanation.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const sessionStats = computeVerificationStats(history);

  const handleSelectModeFromBento = (mode: InputType) => {
    onTabChange(mode);
    setValidationError(null);
    setServiceError(null);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50/70 py-10">
      <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left / Main Verification Workbench */}
        <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-[#0B192C] mb-1.5">
              Verification Workbench
            </h1>
            <p className="text-sm text-slate-600">
              Submit a text claim, article URL, or uploaded image for multi-stage evidence investigation.
            </p>
          </div>

          {geminiConfigured === false && (
            <div
              role="alert"
              className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
            >
              <p className="font-semibold mb-1">Gemini AI Service Credential Not Configured</p>
              <p className="text-amber-900 leading-relaxed">
                The server-side <code className="font-mono text-xs">GEMINI_API_KEY</code> environment secret is currently unset. Configure <code className="font-mono text-xs">GEMINI_API_KEY</code> in the platform&apos;s Settings &gt; Secrets panel to run live verification analyses.
              </p>
            </div>
          )}

          {/* Unified Input Mode Tabs */}
          <div
            role="tablist"
            aria-label="Verification input methods"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'text'}
              onClick={() => {
                onTabChange('text');
                setValidationError(null);
                setServiceError(null);
              }}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'text'
                  ? 'bg-white text-[#0B192C] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span>Text Claim</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'url'}
              onClick={() => {
                onTabChange('url');
                setValidationError(null);
                setServiceError(null);
              }}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'url'
                  ? 'bg-white text-[#0B192C] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span>Article URL</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'image'}
              onClick={() => {
                onTabChange('image');
                setValidationError(null);
                setServiceError(null);
              }}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'image'
                  ? 'bg-white text-[#0B192C] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span>Image</span>
            </button>
          </div>

          <form onSubmit={handleAnalyse} noValidate>
            {/* A. Text Verification */}
            {activeTab === 'text' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="claim-textarea" className="block text-sm font-medium text-[#0B192C]">
                    News headline, article excerpt, or factual claim
                  </label>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {textClaim.length}/{FIRESTORE_LIMITS.SUBMITTED_INPUT_MAX_LENGTH}
                  </span>
                </div>
                <textarea
                  id="claim-textarea"
                  rows={6}
                  value={textClaim}
                  onChange={(e) => {
                    setTextClaim(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="Paste a headline, social post, or factual claim to investigate..."
                  disabled={isAnalyzing}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/15 disabled:bg-slate-50"
                />
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs text-slate-500">Load sample:</span>
                  {SAMPLE_CLAIMS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => {
                        setTextClaim(sample.text);
                        setValidationError(null);
                        setServiceError(null);
                      }}
                      className="px-2.5 py-1 rounded border border-slate-200 text-xs text-slate-700 hover:border-cyan-600 hover:text-cyan-800 transition-colors cursor-pointer"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* B. URL Verification */}
            {activeTab === 'url' && (
              <div className="space-y-3">
                <label htmlFor="article-url-input" className="block text-sm font-medium text-[#0B192C]">
                  Public news article URL
                </label>
                <input
                  id="article-url-input"
                  type="url"
                  value={articleUrl}
                  onChange={(e) => {
                    setArticleUrl(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="https://www.reuters.com/..."
                  disabled={isAnalyzing}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/15 disabled:bg-slate-50"
                />
                <p className="text-xs text-slate-500 leading-relaxed">
                  TruthLens AI fetches public <code className="font-mono">http://</code> or <code className="font-mono">https://</code> pages server-side, extracts the article text and key claims, and cross-checks them against external sources.
                </p>
              </div>
            )}

            {/* C. Image Verification */}
            {activeTab === 'image' && (
              <div className="space-y-4">
                <div>
                  <span className="block text-sm font-medium text-[#0B192C] mb-2">
                    Upload news screenshot or image (JPG, JPEG, PNG, WEBP · max 6 MB)
                  </span>
                  <input
                    ref={fileInputRef}
                    id="image-upload-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    aria-label="Upload image file for verification"
                    onChange={(e) => handleImageSelect(e.target.files?.[0])}
                  />

                  {!imageFile ? (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        handleImageSelect(e.dataTransfer.files?.[0]);
                      }}
                      className={`rounded-xl border border-dashed p-8 text-center transition-colors ${
                        isDragging
                          ? 'border-cyan-600 bg-cyan-50/50'
                          : 'border-slate-300 bg-slate-50/60'
                      }`}
                    >
                      <Upload className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
                      <p className="text-sm font-medium text-slate-800 mb-1">
                        Drag and drop an image here, or choose a file
                      </p>
                      <p className="text-xs text-slate-500 mb-4">
                        Supports JPG, JPEG, PNG, and WEBP screenshots or photographs
                      </p>
                      <button
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-[#0B192C] hover:border-cyan-600 transition-colors cursor-pointer"
                      >
                        Select Image File
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex items-center justify-between gap-4 mb-3">
                        <div className="text-xs text-slate-600 truncate">
                          <span className="font-medium text-slate-900">{imageFile.name}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            {(imageFile.sizeBytes / 1024).toFixed(1)} KB
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{imageFile.mimeType}</span>
                        </div>
                        <button
                          type="button"
                          disabled={isAnalyzing}
                          onClick={() => {
                            setImageFile(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          aria-label="Remove uploaded image"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-xs text-slate-700 hover:text-rose-700 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                      <div className="rounded-lg overflow-hidden border border-slate-200 bg-white max-h-72 flex items-center justify-center">
                        <img
                          src={imageFile.dataUrl}
                          alt={`Preview of ${imageFile.name}`}
                          className="max-h-72 w-auto object-contain"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="image-context-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Optional accompanying claim or context (helps verify date/location claims)
                  </label>
                  <input
                    id="image-context-input"
                    type="text"
                    value={imageContextNote}
                    onChange={(e) => setImageContextNote(e.target.value)}
                    placeholder="e.g., Claimed to show flooding in Valencia this week..."
                    disabled={isAnalyzing}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-600/15"
                  />
                </div>
              </div>
            )}

            {/* Inline Validation Error */}
            {validationError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Upstream Service Error */}
            {serviceError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 flex items-start gap-2.5"
              >
                <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
                <div>
                  <p className="font-semibold mb-0.5">Verification could not be completed</p>
                  <p className="text-rose-800 leading-relaxed">{serviceError.message}</p>
                </div>
              </div>
            )}

            {/* Live 5-Stage Progress Indicator */}
            {isAnalyzing && (
              <div
                aria-live="polite"
                className="mt-5 rounded-xl border border-cyan-200 bg-cyan-50/50 p-5"
              >
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#0B192C] mb-3">
                  <Loader2 className="w-4 h-4 text-cyan-700 animate-spin" aria-hidden="true" />
                  <span>Running 5-Stage Verification Pipeline...</span>
                </div>
                <p className="text-xs text-slate-700 mb-4">{stageDetail}</p>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {PIPELINE_STEPS.map((step) => {
                    const isDone = currentStage > step.stage;
                    const isActive = currentStage === step.stage;
                    return (
                      <div
                        key={step.stage}
                        className={`px-3 py-2 rounded-lg border text-xs transition-colors ${
                          isDone
                            ? 'border-emerald-200 bg-white text-emerald-800'
                            : isActive
                              ? 'border-cyan-500 bg-white text-[#0B192C] font-semibold'
                              : 'border-slate-200 bg-white/60 text-slate-400'
                        }`}
                      >
                        <span className="font-mono block text-[11px] tabular-nums">
                          0{step.stage}
                        </span>
                        <span className="block truncate">{step.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-6 flex items-center justify-between gap-4 pt-4 border-t border-slate-100">
              <p className="text-xs text-slate-500">
                Cross-checked against live search citations
              </p>
              <ShimmerButton type="submit" disabled={isAnalyzing}>
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Analysing...</span>
                  </>
                ) : (
                  <span>Analyse</span>
                )}
              </ShimmerButton>
            </div>
          </form>
        </section>

        {/* Right / Verification History Panel */}
        <aside className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#0B192C]">Verification History</h2>
              <p className="text-xs text-slate-500">
                {user
                  ? `Synced to cloud · ${user.displayName || user.email || 'Signed in'}`
                  : 'Session history · Sign in to save across sessions'}
              </p>
            </div>

            {authReady && (
              user ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:border-slate-300 hover:text-[#0B192C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleGoogleSignIn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-medium text-[#0B192C] hover:border-cyan-600 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
              )
            )}
          </div>

          {authError && (
            <p className="mb-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {authError}
            </p>
          )}
          {historyError && (
            <p className="mb-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {historyError}
            </p>
          )}

          {/* Filter & Search Controls */}
          <div className="space-y-3 mb-4">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Filter saved reports..."
                aria-label="Filter saved verification reports"
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
              {(['ALL', 'TRUE', 'FALSE', 'MISLEADING', 'UNVERIFIED'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setHistoryFilter(status)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    historyFilter === status
                      ? 'bg-white text-[#0B192C] shadow-sm'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  {status === 'ALL' ? 'All' : status}
                </button>
              ))}
            </div>
          </div>

          {historyLoading ? (
            <div className="py-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-cyan-700" aria-hidden="true" />
              <span>Loading verification history...</span>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <p className="text-sm font-medium text-slate-700 mb-1">
                {history.length === 0 ? 'No verifications yet' : 'No matching reports'}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                {history.length === 0
                  ? 'Submit a claim, URL, or image on the left to generate your first evidence-backed verification report.'
                  : 'Adjust your search term or verdict filter to see other reports.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 max-h-[520px] overflow-y-auto pr-1">
              {filteredHistory.map((item) => (
                <li key={item.id} className="py-3.5 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectReport(item)}
                      className="text-left flex-1 min-w-0 group cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <VerdictInlineLabel verdict={item.verdict} />
                        <span className="text-xs text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-slate-500 uppercase font-mono">
                          {item.inputType}
                        </span>
                        <span className="text-xs text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs text-slate-500 font-mono tabular-nums">
                          {item.confidencePercentage}%
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#0B192C] group-hover:text-cyan-700 transition-colors line-clamp-2">
                        {item.submittedInput}
                      </p>
                      <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                        {new Date(item.verifiedAt).toLocaleString()}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteReport(item.id)}
                      aria-label={`Delete verification report: ${item.submittedInput.slice(0, 40)}`}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      {/* Dashboard Bento Grid: Live Session Statistics & Input Capabilities */}
      <section aria-labelledby="dashboard-overview-heading" className="max-w-7xl mx-auto px-6 mt-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
          <div>
            <h2 id="dashboard-overview-heading" className="text-lg font-semibold text-[#0B192C]">
              Verification Overview &amp; Capabilities
            </h2>
            <p className="text-xs text-slate-500">
              Live metrics computed directly from your session and saved reports, alongside all three verification modes.
            </p>
          </div>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {sessionStats.totalReports > 0 ? (
              <>
                Mean confidence:{' '}
                <NumberTicker
                  value={sessionStats.averageConfidence}
                  suffix="%"
                  className="font-semibold text-[#0B192C]"
                />
              </>
            ) : (
              'Ready for first check'
            )}
          </p>
        </div>

        <BentoGrid>
          <BentoCard
            className="md:col-span-2"
            dark
            title="Session Verification Statistics"
            description="Counts reflect completed investigations currently stored in your workspace history."
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
              <div className="rounded-lg border border-slate-800 bg-[#11243E]/70 p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                  Verifications Run
                </p>
                <p className="text-2xl font-bold text-white">
                  <NumberTicker value={sessionStats.totalReports} />
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#11243E]/70 p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                  Sources Grounded
                </p>
                <p className="text-2xl font-bold text-cyan-300">
                  <NumberTicker value={sessionStats.totalGroundedSources} />
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#11243E]/70 p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                  Verified True
                </p>
                <p className="text-2xl font-bold text-emerald-300">
                  <NumberTicker value={sessionStats.verifiedTrue} />
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#11243E]/70 p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                  Flagged Claims
                </p>
                <p className="text-2xl font-bold text-rose-300">
                  <NumberTicker value={sessionStats.flaggedFalseOrMisleading} />
                </p>
              </div>
            </div>
          </BentoCard>

          <BentoCard
            icon={<FileText className="w-5 h-5" />}
            title="Text Claim Analysis"
            description="Extract discrete factual statements, entities, and dates from headlines or social posts and cross-check against authoritative reporting."
            active={activeTab === 'text'}
            actionLabel={activeTab === 'text' ? 'Active in workbench' : 'Use Text Claim'}
            onAction={() => handleSelectModeFromBento('text')}
          />

          <BentoCard
            icon={<Globe className="w-5 h-5" />}
            title="Article URL Investigation"
            description="Fetch public news pages server-side, isolate primary claims, and compare against independent primary sources and timelines."
            active={activeTab === 'url'}
            actionLabel={activeTab === 'url' ? 'Active in workbench' : 'Use Article URL'}
            onAction={() => handleSelectModeFromBento('url')}
          />

          <BentoCard
            className="md:col-span-2"
            icon={<ImageIcon className="w-5 h-5" />}
            title="Image &amp; OCR Forensics"
            description="Inspect uploaded screenshots and photographs (JPG, JPEG, PNG, WEBP) to transcribe visible text, assess context, and check visual consistency."
            active={activeTab === 'image'}
            actionLabel={activeTab === 'image' ? 'Active in workbench' : 'Use Image Upload'}
            onAction={() => handleSelectModeFromBento('image')}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 pt-1">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                <span className="font-semibold text-[#0B192C] block mb-0.5">OCR &amp; Context Match</span>
                Transcribes embedded headlines or captions and verifies claimed dates and locations.
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                <span className="font-semibold text-[#0B192C] block mb-0.5">Honest Forensic Boundary</span>
                Flags visual anomalies conservatively without making unverified synthetic-image claims.
              </div>
            </div>
          </BentoCard>
        </BentoGrid>
      </section>
    </main>
  );
}
