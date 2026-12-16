import React, { useEffect, useState } from 'react';

interface BlurFadeProps {
  children: React.ReactNode;
  delayMs?: number;
  durationMs?: number;
  yOffset?: number;
  className?: string;
}

export function BlurFade({
  children,
  delayMs = 0,
  durationMs = 360,
  yOffset = 10,
  className = '',
}: BlurFadeProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, Math.max(0, delayMs));
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  return (
    <div
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        filter: visible ? 'blur(0px)' : 'blur(6px)',
        transform: visible ? 'translate3d(0, 0, 0)' : `translate3d(0, ${yOffset}px, 0)`,
        transitionProperty: 'opacity, transform, filter',
        transitionDuration: `${durationMs}ms`,
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {children}
    </div>
  );
}
