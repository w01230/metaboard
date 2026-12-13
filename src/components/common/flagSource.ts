import unknownRegion from '../../assets/unknown-region.svg?inline';
import direct from '../../assets/strategy-direct.svg?inline';
import reject from '../../assets/strategy-reject.svg?inline';
import auto from '../../assets/strategy-auto.svg?inline';
import fallback from '../../assets/strategy-fallback.svg?inline';
import select from '../../assets/strategy-select.svg?inline';
import globalFlag from '../../assets/strategy-global.svg?inline';
import type { NodeFlag } from '../../utils/proxy';

const icons = {
  'unknown-region': unknownRegion,
  'strategy-direct': direct,
  'strategy-reject': reject,
  'strategy-auto': auto,
  'strategy-fallback': fallback,
  'strategy-select': select,
  'strategy-global': globalFlag,
};

const baseUrl = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** Strategy artwork fills a group rectangle; circular node images crop it with object-fit. */
export function getFlagSource({ code, icon }: NodeFlag, shape: 'rect' | 'circle') {
  if (code) return `${baseUrl}/flags/${shape}/${code}.svg`;
  return icon ? icons[icon] : null;
}
