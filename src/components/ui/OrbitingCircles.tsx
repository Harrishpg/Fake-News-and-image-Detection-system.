import React from 'react';
import { Eye, FileSearch, Globe, Layers, ScanText, Shield } from 'lucide-react';

export function OrbitingCirclesShowcase() {
  const innerNodes = [
    { label: 'Claim Parser', icon: FileSearch, delay: '0s' },
    { label: 'OCR Vision', icon: ScanText, delay: '-11s' },
  ];

  const outerNodes = [
    { label: 'Search Grounding', icon: Globe, delay: '0s' },
    { label: 'Context Check', icon: Layers, delay: '-9.5s' },
    { label: 'Visual Forensics', icon: Eye, delay: '-19s' },
  ];

  return (
    <div
      aria-label="Orbiting AI verification capability architecture"
      className="relative mx-auto flex h-[320px] sm:h-[360px] w-full max-w-[380px] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70"
    >
      {/* Concentric orbital rings */}
      <div
        aria-hidden="true"
        className="absolute h-[168px] w-[168px] rounded-full border border-slate-200"
      />
      <div
        aria-hidden="true"
        className="absolute h-[268px] w-[268px] rounded-full border border-dashed border-slate-300"
      />

      {/* Central core */}
      <div className="relative z-10 flex flex-col items-center justify-center w-24 h-24 rounded-full bg-[#0B192C] text-white border border-[#132744] shadow-sm text-center px-2">
        <Shield className="w-5 h-5 text-cyan-400 mb-1" aria-hidden="true" />
        <span className="text-[11px] font-semibold leading-tight">Gemini Engine</span>
      </div>

      {/* Inner orbit nodes */}
      {innerNodes.map((node) => {
        const Icon = node.icon;
        return (
          <div
            key={node.label}
            className="absolute flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#0B192C] shadow-xs animate-orbit-cw whitespace-nowrap"
            style={
              {
                '--orbit-radius': '84px',
                '--orbit-duration': '22s',
                animationDelay: node.delay,
              } as React.CSSProperties
            }
          >
            <Icon className="w-3.5 h-3.5 text-cyan-700 shrink-0" aria-hidden="true" />
            <span>{node.label}</span>
          </div>
        );
      })}

      {/* Outer orbit nodes */}
      {outerNodes.map((node) => {
        const Icon = node.icon;
        return (
          <div
            key={node.label}
            className="absolute flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#0B192C] shadow-xs animate-orbit-ccw whitespace-nowrap"
            style={
              {
                '--orbit-radius': '134px',
                '--orbit-duration': '28.5s',
                animationDelay: node.delay,
              } as React.CSSProperties
            }
          >
            <Icon className="w-3.5 h-3.5 text-cyan-700 shrink-0" aria-hidden="true" />
            <span>{node.label}</span>
          </div>
        );
      })}
    </div>
  );
}
