import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

export type AppView = 'landing' | 'login' | 'dashboard' | 'report';

interface HeaderProps {
  currentView: AppView;
  isSignedIn: boolean;
  onNavigateView: (view: AppView, sectionId?: string) => void;
  onStartVerification: () => void;
}

export function Header({
  currentView,
  isSignedIn,
  onNavigateView,
  onStartVerification,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (view: AppView, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigateView(view, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('landing', 'top')}
          className="text-lg font-bold tracking-tight text-[#0B192C] hover:text-cyan-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-600 rounded"
        >
          TruthLens AI
        </button>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => handleNavClick('landing', 'how-it-works')}
            className="hover:text-[#0B192C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('landing', 'features')}
            className="hover:text-[#0B192C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('landing', 'transparency')}
            className="hover:text-[#0B192C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Transparency
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'dashboard' || currentView === 'report'
                ? 'text-[#0B192C] font-semibold underline underline-offset-4 decoration-cyan-600'
                : 'hover:text-[#0B192C] hover:underline underline-offset-4'
            }`}
          >
            Workspace
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('login')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'login'
                ? 'text-[#0B192C] font-semibold underline underline-offset-4 decoration-cyan-600'
                : 'hover:text-[#0B192C] hover:underline underline-offset-4'
            }`}
          >
            {isSignedIn ? 'Account' : 'Sign In'}
          </button>
        </nav>

        {/* Zone 3: 1 primary CTA button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onStartVerification();
            }}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#132744] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600"
          >
            {currentView === 'report' ? 'New Verification' : 'Get Started'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-6 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleNavClick('landing', 'how-it-works')}
            className="block w-full text-left py-2.5 text-sm font-medium text-slate-700 hover:text-[#0B192C]"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('landing', 'features')}
            className="block w-full text-left py-2.5 text-sm font-medium text-slate-700 hover:text-[#0B192C]"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('landing', 'transparency')}
            className="block w-full text-left py-2.5 text-sm font-medium text-slate-700 hover:text-[#0B192C]"
          >
            Transparency
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="block w-full text-left py-2.5 text-sm font-medium text-slate-700 hover:text-[#0B192C]"
          >
            Workspace
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('login')}
            className="block w-full text-left py-2.5 text-sm font-medium text-slate-700 hover:text-[#0B192C]"
          >
            {isSignedIn ? 'Account' : 'Sign In'}
          </button>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onStartVerification();
              }}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#132744]"
            >
              {currentView === 'report' ? 'New Verification' : 'Get Started'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
