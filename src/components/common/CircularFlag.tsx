import React from 'react';
import { Globe } from 'lucide-react';
import type { NodeFlag } from '../../utils/proxy';
import { getFlagSource } from './flagSource';

export interface CircularFlagProps {
  flag: NodeFlag;
  size?: number; // e.g. 20 (nodes) or 24 (headers / selected)
  className?: string;
  alt?: string;
}

/**
 * Renders a recognized region flag, a strategy or unknown-region icon,
 * or the neutral Globe fallback for generic identities.
 * Fixed-size with non-shrinking flex styles to prevent clipping at narrow widths.
 */
export const CircularFlag: React.FC<CircularFlagProps> = ({
  flag,
  size = 20,
  className = '',
  alt
}) => {
  const flagSrc = getFlagSource(flag, 'circle');

  if (flagSrc) {
    return (
      <img
        src={flagSrc}
        alt={alt !== undefined ? alt : ''}
        aria-hidden="true"
        width={size}
        height={size}
        className={`circular-flag-img${flag.icon ? ` ${flag.icon}-flag` : ''} ${className}`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          minWidth: `${size}px`,
          minHeight: `${size}px`,
          borderRadius: '50%',
          flexShrink: 0,
          display: 'inline-block',
          verticalAlign: 'middle',
          objectFit: 'cover'
        }}
        loading="lazy"
        decoding="async"
      />
    );
  }

  return (
    <span
      className={`circular-flag-globe ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: `${size}px`,
        height: `${size}px`,
        minWidth: `${size}px`,
        minHeight: `${size}px`,
        flexShrink: 0,
        verticalAlign: 'middle'
      }}
      aria-hidden="true"
    >
      <Globe size={Math.max(14, size - 4)} className="neutral-globe-icon" />
    </span>
  );
};
