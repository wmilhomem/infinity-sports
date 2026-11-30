import { useState } from 'react';
import { Activity } from 'lucide-react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  title?: string;
  className?: string;
}

export function ResilientImage({
  src,
  alt,
  title,
  className = '',
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#10151D] via-[#131B24] to-[#0B0E14] text-slate-400 ${className}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 320 200"
          className="absolute inset-0 h-full w-full opacity-20"
        >
          <defs>
            <pattern id="grid-fallback" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect width="320" height="200" fill="url(#grid-fallback)" />
        </svg>
        <Activity className="relative z-10 h-6 w-6 text-cyan-400/80 mb-2" />
        {title ? (
          <span className="relative z-10 text-xs font-medium tracking-wide text-slate-300">
            {title}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
