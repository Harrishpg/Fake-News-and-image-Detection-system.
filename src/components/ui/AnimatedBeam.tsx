import React from 'react';
import { FileText, Globe, ImageIcon, Scale, Search, ShieldCheck } from 'lucide-react';

export function AnimatedBeamWorkflow() {
  return (
    <div
      aria-label="Animated verification pipeline diagram showing inputs flowing through extraction, search grounding, and verdict synthesis"
      className="relative rounded-xl border border-slate-200 bg-white p-6 sm:p-8 overflow-hidden"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center relative z-10">
        {/* Left Column: Input Channels */}
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-3 flex items-center gap-3">
            <FileText className="w-4 h-4 text-cyan-700 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-[#0B192C]">Text Claims</p>
              <p className="text-[11px] text-slate-500">Headlines &amp; statements</p>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-3 flex items-center gap-3">
            <Globe className="w-4 h-4 text-cyan-700 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-[#0B192C]">Article URLs</p>
              <p className="text-[11px] text-slate-500">Extracted web pages</p>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-3 flex items-center gap-3">
            <ImageIcon className="w-4 h-4 text-cyan-700 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-[#0B192C]">Images &amp; OCR</p>
              <p className="text-[11px] text-slate-500">Screenshots &amp; photos</p>
            </div>
          </div>
        </div>

        {/* Center Column: Core TruthLens Hub */}
        <div className="flex flex-col items-center justify-center py-4">
          <div className="rounded-xl border border-[#132744] bg-[#0B192C] text-white px-6 py-5 text-center shadow-sm max-w-[220px] w-full">
            <ShieldCheck className="w-7 h-7 text-cyan-400 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-semibold">TruthLens Core</p>
            <p className="text-xs text-slate-300 mt-1">
              Claim Parsing · Context · Cross-Check
            </p>
          </div>
        </div>

        {/* Right Column: Evidence & Verdict Outputs */}
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-3 flex items-center gap-3">
            <Search className="w-4 h-4 text-cyan-700 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-[#0B192C]">Live Search Grounding</p>
              <p className="text-[11px] text-slate-500">Official &amp; news citations</p>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-3 flex items-center gap-3">
            <Scale className="w-4 h-4 text-cyan-700 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-[#0B192C]">Evidence Verdict</p>
              <p className="text-[11px] text-slate-500">TRUE · FALSE · MISLEADING · UNVERIFIED</p>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop SVG Animated Beams behind grid */}
      <svg
        aria-hidden="true"
        viewBox="0 0 900 220"
        preserveAspectRatio="none"
        className="hidden md:block pointer-events-none absolute inset-0 w-full h-full z-0"
      >
        {/* Static subtle base tracks */}
        <g fill="none" stroke="#E2E8F0" strokeWidth="2">
          <path d="M 255 44 C 330 44, 340 110, 395 110" />
          <path d="M 255 110 L 395 110" />
          <path d="M 255 176 C 330 176, 340 110, 395 110" />
          <path d="M 505 110 C 565 110, 580 74, 645 74" />
          <path d="M 505 110 C 565 110, 580 148, 645 148" />
        </g>

        {/* Animated directional cyan pulses */}
        <g fill="none" stroke="#0891B2" strokeWidth="2.2" strokeLinecap="round">
          <path d="M 255 44 C 330 44, 340 110, 395 110" className="animate-beam-dash" />
          <path
            d="M 255 110 L 395 110"
            className="animate-beam-dash"
            style={{ animationDelay: '0.6s' }}
          />
          <path
            d="M 255 176 C 330 176, 340 110, 395 110"
            className="animate-beam-dash"
            style={{ animationDelay: '1.2s' }}
          />
          <path
            d="M 505 110 C 565 110, 580 74, 645 74"
            className="animate-beam-dash"
            style={{ animationDelay: '0.4s' }}
          />
          <path
            d="M 505 110 C 565 110, 580 148, 645 148"
            className="animate-beam-dash"
            style={{ animationDelay: '1.0s' }}
          />
        </g>
      </svg>
    </div>
  );
}
