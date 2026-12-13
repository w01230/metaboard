import React from 'react';
import { CircularFlag } from './CircularFlag';
import type { ProxyItem } from '../../types/api';
import { getNodeFlag } from '../../utils/proxy';
import { getFlagSource } from './flagSource';

/** Group-only rectangular flags; node flags keep their existing circular shape. */
export const ProxyGroupIcon: React.FC<{
  group: ProxyItem;
  className?: string;
  fallbackSize?: number;
}> = ({ group, className = 'group-flag-icon', fallbackSize = 16 }) => {
  const flag = getNodeFlag(group.name, group);
  const src = getFlagSource(flag, 'rect');
  if (!src) {
    return <CircularFlag flag={flag} size={fallbackSize} className={className} />;
  }

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={20}
      height={15}
      className={`proxy-group-rect-flag${flag.icon ? ` ${flag.icon}-flag` : ''} ${className}`}
      decoding="async"
    />
  );
};
