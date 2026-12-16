import React from 'react';

interface BorderBeamProps {
  colorFrom?: string;
  colorTo?: string;
  durationSec?: number;
  className?: string;
}

export function BorderBeam({
  colorFrom = '#0891B2',
  colorTo = '#0B192C',
  durationSec = 7,
  className = '',
}: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 rounded-[inherit] p-[1.5px] overflow-hidden ${className}`}
      style={{
        WebkitMask:
          'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
        WebkitMaskComposite: 'xor',
        maskComposite: 'exclude',
      }}
    >
      <div
        className="absolute -inset-[100%] animate-border-beam"
        style={{
          animationDuration: `${durationSec}s`,
          background: `conic-gradient(from 0deg, transparent 0deg, transparent 275deg, ${colorFrom} 315deg, ${colorTo} 348deg, transparent 360deg)`,
        }}
      />
    </div>
  );
}
