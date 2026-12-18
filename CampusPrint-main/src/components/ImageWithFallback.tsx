import React, { useState } from 'react';

interface ImageWithFallbackProps {
  src: string;
  /** Tried when `src` fails to load (for example, a photo that has not been uploaded yet). */
  fallbackSrc?: string;
  alt: string;
  className?: string;
  /** Text shown on the designed placeholder when no photo can be loaded. */
  label?: string;
  /** Material Symbols icon name for the placeholder. */
  icon?: string;
  iconSize?: number;
  /** Load immediately instead of lazily. Use for the first image on a page. */
  priority?: boolean;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  fallbackSrc,
  alt,
  className = '',
  label,
  icon = 'image',
  iconSize = 40,
  priority = false,
}) => {
  const sources = [src, fallbackSrc].filter((value): value is string => Boolean(value));
  const [attempt, setAttempt] = useState(0);

  if (attempt >= sources.length) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-gutter-xs text-center bg-gradient-to-br from-light-secondary-container to-light-surface-container-low text-light-primary ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="material-symbols-outlined" style={{ fontSize: iconSize }} aria-hidden="true">
          {icon}
        </span>
        {label && iconSize >= 32 && (
          <span className="px-gutter-md font-label text-label-md text-light-on-surface-variant">{label}</span>
        )}
      </div>
    );
  }

  return (
    <img
      key={sources[attempt]}
      src={sources[attempt]}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      {...(priority ? { fetchPriority: 'high' as const } : {})}
      onError={() => setAttempt((current) => current + 1)}
      className={className}
    />
  );
};
