import React from 'react';

interface ShimmerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export function ShimmerButton({
  children,
  className = '',
  disabled,
  ...props
}: ShimmerButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled}
      className={`group relative overflow-hidden inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#0B192C] text-white text-sm font-medium hover:bg-[#132744] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600 ${className}`}
    >
      {!disabled && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-cyan-300/25 to-transparent animate-shimmer-sweep"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
