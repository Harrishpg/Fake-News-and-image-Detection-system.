import React from 'react';

interface BentoGridProps {
  children: React.ReactNode;
  className?: string;
}

export function BentoGrid({ children, className = '' }: BentoGridProps) {
  return (
    <div className={`grid grid-cols-1 md:grid-cols-3 gap-5 ${className}`}>
      {children}
    </div>
  );
}

interface BentoCardProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  active?: boolean;
  dark?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export function BentoCard({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  active = false,
  dark = false,
  className = '',
  children,
}: BentoCardProps) {
  const surfaceClasses = dark
    ? 'bg-[#0B192C] text-white border-[#132744]'
    : active
      ? 'bg-cyan-50/40 text-slate-900 border-cyan-600'
      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300';

  return (
    <div
      className={`rounded-xl border p-6 flex flex-col justify-between transition-colors ${surfaceClasses} ${className}`}
    >
      <div>
        <div className="flex items-center gap-2.5 mb-2.5">
          {icon && (
            <span className={dark ? 'text-cyan-400' : 'text-cyan-700'} aria-hidden="true">
              {icon}
            </span>
          )}
          <h3 className={`text-base font-semibold ${dark ? 'text-white' : 'text-[#0B192C]'}`}>
            {title}
          </h3>
        </div>
        <p
          className={`text-sm leading-relaxed ${
            dark ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          {description}
        </p>
        {children && <div className="mt-4">{children}</div>}
      </div>

      {actionLabel && onAction && (
        <div className={`mt-5 pt-3 border-t ${dark ? 'border-slate-800' : 'border-slate-100'}`}>
          <button
            type="button"
            onClick={onAction}
            className={`text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              dark
                ? 'text-cyan-300 hover:text-white'
                : 'text-[#0B192C] hover:text-cyan-700'
            }`}
          >
            {actionLabel} &rarr;
          </button>
        </div>
      )}
    </div>
  );
}
