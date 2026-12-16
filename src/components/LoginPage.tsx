import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cloud,
  FileCheck2,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { formatFirebaseAuthError } from '../lib/firebaseAuthErrors';
import { BorderBeam } from './ui/BorderBeam';
import { NumberTicker } from './ui/NumberTicker';
import { ShimmerButton } from './ui/ShimmerButton';

interface LoginPageProps {
  user: User | null;
  authReady: boolean;
  savedReportCount: number;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onContinueToDashboard: () => void;
  onBackHome: () => void;
}

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function LoginPage({
  user,
  authReady,
  savedReportCount,
  onSignIn,
  onSignOut,
  onContinueToDashboard,
  onBackHome,
}: LoginPageProps) {
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    setBusy(true);
    try {
      await onSignIn();
      onContinueToDashboard();
    } catch (err) {
      setErrorMessage(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOutClick = async () => {
    setErrorMessage(null);
    setBusy(true);
    try {
      await onSignOut();
    } catch (err) {
      setErrorMessage(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex-1 bg-slate-50/70 py-12 lg:py-20">
      <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        {/* Left column: Value context & access boundaries */}
        <section className="lg:col-span-6 flex flex-col justify-between py-2">
          <div>
            <p className="text-sm font-semibold text-cyan-700 mb-3">
              Workspace Authentication
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0B192C] leading-[1.15] text-balance mb-4">
              Sign in to sync your verification archive across sessions.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
              Authenticate with your Google account to save every evidence-backed claim check, source list, and image inspection privately in your cloud history.
            </p>

            <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
              <div className="py-4 flex items-start gap-3.5">
                <Cloud className="w-5 h-5 text-cyan-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-[#0B192C]">
                    Cross-Session Report History
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                    Reload full verdicts, extracted claims, and grounded URLs anytime you return to TruthLens AI.
                  </p>
                </div>
              </div>

              <div className="py-4 flex items-start gap-3.5">
                <Lock className="w-5 h-5 text-cyan-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-[#0B192C]">
                    Private Per-Account Access Control
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                    Firestore security rules isolate saved reports strictly to the authenticated account owner.
                  </p>
                </div>
              </div>

              <div className="py-4 flex items-start gap-3.5">
                <FileCheck2 className="w-5 h-5 text-cyan-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-[#0B192C]">
                    Optional Guest Workbench Access
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                    Need a one-off check without signing in? Continue directly in session-only mode with instant JSON export.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
            <span>Firebase Authentication</span>
            <span aria-hidden="true">·</span>
            <span>Owner-Scoped Cloud Storage</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onBackHome}
              className="text-cyan-700 font-medium hover:underline cursor-pointer"
            >
              Back to Overview
            </button>
          </div>
        </section>

        {/* Right column: Clean authentication card */}
        <section className="lg:col-span-6 flex flex-col justify-center">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm">
            <BorderBeam colorFrom="#0891B2" colorTo="#0B192C" durationSec={8} />

            <div className="relative z-10">
              {!authReady ? (
                <div className="py-12 text-center space-y-3">
                  <Loader2
                    className="w-6 h-6 animate-spin text-cyan-700 mx-auto"
                    aria-hidden="true"
                  />
                  <p className="text-sm text-slate-600">
                    Checking workspace session...
                  </p>
                </div>
              ) : user ? (
                <div>
                  <div className="flex items-center gap-2.5 text-emerald-700 mb-3">
                    <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span className="text-sm font-semibold">Signed In</span>
                  </div>
                  <h2 className="text-xl font-bold text-[#0B192C] mb-1">
                    {user.displayName || 'TruthLens Investigator'}
                  </h2>
                  <p className="text-sm text-slate-600 mb-6 break-all">
                    {user.email || 'Authenticated Google account'}
                  </p>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 mb-6 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500">Saved Cloud Reports</p>
                      <p className="text-2xl font-bold text-[#0B192C]">
                        <NumberTicker value={savedReportCount} />
                      </p>
                    </div>
                    <span className="text-xs font-mono text-slate-500">
                      Cloud Sync Active
                    </span>
                  </div>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <ShimmerButton
                      type="button"
                      onClick={onContinueToDashboard}
                      className="w-full py-3"
                    >
                      <span>Open Verification Workspace</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </ShimmerButton>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSignOutClick}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:border-slate-300 hover:text-[#0B192C] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      <span>{busy ? 'Signing out...' : 'Sign Out'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-2 text-cyan-700 mb-3">
                    <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                    <span className="text-xs font-semibold">
                      TruthLens Account Access
                    </span>
                  </div>
                  <h2 className="text-2xl font-bold text-[#0B192C] mb-2">
                    Sign in to TruthLens AI
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed mb-7">
                    Use your verified Google account for one-click popup sign-in. No separate password is required.
                  </p>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-start gap-2.5 leading-relaxed"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleGoogleLogin}
                      className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#0B192C] hover:border-cyan-600 hover:bg-slate-50/60 disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600"
                    >
                      {busy ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-cyan-700" aria-hidden="true" />
                          <span>Connecting to Google...</span>
                        </>
                      ) : (
                        <>
                          <GoogleMark />
                          <span>Continue with Google</span>
                        </>
                      )}
                    </button>

                    <div className="relative py-3">
                      <div className="border-t border-slate-200" />
                      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 text-xs text-slate-400">
                        or
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={onContinueToDashboard}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B192C] text-white text-sm font-medium hover:bg-[#132744] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600"
                    >
                      <span>Continue as Guest</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>

                  <p className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
                    Google Sign-In uses your Firebase project&apos;s authorized popup flow and only stores verification reports you create while signed in.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
