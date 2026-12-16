import React from 'react';

interface MarqueeProps {
  items: Array<{ name: string; category: string }>;
  durationSec?: number;
  className?: string;
}

export function Marquee({ items, durationSec = 34, className = '' }: MarqueeProps) {
  const renderRow = (hiddenFromScreenReaders: boolean) => (
    <div
      aria-hidden={hiddenFromScreenReaders}
      className="flex items-center shrink-0 gap-10 pr-10"
    >
      {items.map((item, idx) => (
        <div
          key={`${item.name}-${idx}`}
          className="flex items-baseline gap-2.5 whitespace-nowrap select-none"
        >
          <span className="text-sm sm:text-base font-semibold tracking-tight text-[#0B192C]">
            {item.name}
          </span>
          <span className="text-xs text-slate-400" aria-hidden="true">
            /
          </span>
          <span className="text-xs text-slate-500">{item.category}</span>
        </div>
      ))}
    </div>
  );

  return (
    <div
      className={`group relative overflow-hidden w-full ${className}`}
      style={{
        maskImage:
          'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
        WebkitMaskImage:
          'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
      }}
    >
      <div
        className="flex w-max animate-marquee animate-marquee-pause-on-hover"
        style={{ '--marquee-duration': `${durationSec}s` } as React.CSSProperties}
      >
        {renderRow(false)}
        {renderRow(true)}
      </div>
    </div>
  );
}
