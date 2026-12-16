import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type AppView } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { LoginPage } from './components/LoginPage';
import { VerificationDashboard } from './components/VerificationDashboard';
import { VerificationReportView } from './components/VerificationReportView';
import { BlurFade } from './components/ui/BlurFade';
import {
  deleteVerificationReportFromCloud,
  loadVerificationHistoryFromCloud,
  saveVerificationReportToCloud,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeToAuth,
} from './lib/firebase';
import type { InputType, VerificationReport } from './lib/verificationTypes';

function getInitialView(): AppView {
  if (typeof window === 'undefined') return 'landing';
  const params = new URLSearchParams(window.location.search);
  if (window.location.pathname === '/login' || params.get('view') === 'login') {
    return 'login';
  }
  if (params.get('autostart') === '1') {
    return 'dashboard';
  }
  return 'landing';
}

function TruthLensApp() {
  const [currentView, setCurrentView] = useState<AppView>(getInitialView);
  const [activeTab, setActiveTab] = useState<InputType>('text');
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [sessionReports, setSessionReports] = useState<VerificationReport[]>([]);
  const [cloudReports, setCloudReports] = useState<VerificationReport[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [activeReport, setActiveReport] = useState<VerificationReport | null>(null);
  const [imagePreviews, setImagePreviews] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: { geminiConfigured?: boolean }) => {
        if (active) {
          setGeminiConfigured(Boolean(data.geminiConfigured));
        }
      })
      .catch(() => {
        if (active) setGeminiConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshCloudHistory = useCallback(async (uid: string) => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const loaded = await loadVerificationHistoryFromCloud(uid);
      setCloudReports(loaded);
    } catch (err) {
      setHistoryError(
        err instanceof Error ? err.message : 'Unable to load saved verification history.',
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void refreshCloudHistory(nextUser.uid);
      } else {
        setCloudReports([]);
      }
    });
    return unsubscribe;
  }, [refreshCloudHistory]);

  const handleNavigateView = (view: AppView, sectionId?: string) => {
    setCurrentView(view);
    if (view === 'landing' && sectionId) {
      requestAnimationFrame(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStartVerification = () => {
    setCurrentView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToMode = (mode: InputType) => {
    setActiveTab(mode);
    setCurrentView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReportGenerated = (report: VerificationReport, previewDataUrl?: string) => {
    if (previewDataUrl) {
      setImagePreviews((prev) => ({ ...prev, [report.id]: previewDataUrl }));
    }
    setSessionReports((prev) => [report, ...prev.filter((r) => r.id !== report.id)]);
    setActiveReport(report);
    setCurrentView('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (user) {
      void saveVerificationReportToCloud(report, user.uid)
        .then(() => refreshCloudHistory(user.uid))
        .catch((err) => {
          setHistoryError(
            err instanceof Error ? err.message : 'Report generated, but cloud sync failed.',
          );
        });
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    setSessionReports((prev) => prev.filter((item) => item.id !== reportId));
    setCloudReports((prev) => prev.filter((item) => item.id !== reportId));
    if (activeReport?.id === reportId) {
      setActiveReport(null);
      setCurrentView('dashboard');
    }
    if (user) {
      try {
        await deleteVerificationReportFromCloud(reportId);
      } catch (err) {
        setHistoryError(
          err instanceof Error ? err.message : 'Could not delete report from cloud storage.',
        );
      }
    }
  };

  // Merge cloud reports with any un-synced current session reports
  const mergedHistory = user
    ? [
        ...cloudReports,
        ...sessionReports.filter((s) => !cloudReports.some((c) => c.id === s.id)),
      ]
    : sessionReports;

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Header
        currentView={currentView}
        isSignedIn={Boolean(user)}
        onNavigateView={handleNavigateView}
        onStartVerification={handleStartVerification}
      />

      <BlurFade key={currentView} className="flex-1 flex flex-col">
        {currentView === 'landing' && (
          <LandingPage
            onGetStarted={handleStartVerification}
            onJumpToMode={handleJumpToMode}
          />
        )}

        {currentView === 'login' && (
          <LoginPage
            user={user}
            authReady={authReady}
            savedReportCount={mergedHistory.length}
            onSignIn={async () => {
              await signInWithGoogleAccount();
            }}
            onSignOut={async () => {
              await signOutAccount();
            }}
            onContinueToDashboard={handleStartVerification}
            onBackHome={() => handleNavigateView('landing', 'top')}
          />
        )}

        {currentView === 'dashboard' && (
          <VerificationDashboard
            activeTab={activeTab}
            onTabChange={setActiveTab}
            geminiConfigured={geminiConfigured}
            user={user}
            authReady={authReady}
            history={mergedHistory}
            historyLoading={historyLoading}
            historyError={historyError}
            onSignIn={async () => {
              await signInWithGoogleAccount();
            }}
            onSignOut={async () => {
              await signOutAccount();
            }}
            onReportGenerated={handleReportGenerated}
            onSelectReport={(report) => {
              setActiveReport(report);
              setCurrentView('report');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onDeleteReport={handleDeleteReport}
          />
        )}

        {currentView === 'report' && activeReport && (
          <VerificationReportView
            report={activeReport}
            imagePreviewDataUrl={imagePreviews[activeReport.id]}
            onStartNewVerification={handleStartVerification}
            onBackToDashboard={() => {
              setCurrentView('dashboard');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </BlurFade>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TruthLensApp />
    </ErrorBoundary>
  );
}
