import type { ConnectionItem, RuleItem } from '../types/api';

export type NetworkFilter = 'all' | 'tcp' | 'udp';
export type ConnectionSort = 'download' | 'upload' | 'time' | 'host';

export function getRuleTypes(rules: RuleItem[]): string[] {
  return Array.from(new Set(rules.map((rule) => rule.type)));
}

export function filterRules(rules: RuleItem[], typeFilter: string, search: string): RuleItem[] {
  const hasSearch = !!search.trim();
  const q = search.toLowerCase();
  return rules.filter((rule) => {
    if (typeFilter !== 'ALL' && rule.type !== typeFilter) return false;
    if (!hasSearch) return true;
    return (rule.payload || '').toLowerCase().includes(q) ||
      (rule.proxy || '').toLowerCase().includes(q) ||
      (rule.type || '').toLowerCase().includes(q);
  });
}

export function deriveConnections(
  connections: ConnectionItem[], networkFilter: NetworkFilter, search: string, sortBy: ConnectionSort
): ConnectionItem[] {
  const hasSearch = !!search.trim();
  const q = search.toLowerCase();
  const filtered = connections.filter((conn) => {
    if (networkFilter !== 'all' && conn.metadata.network.toLowerCase() !== networkFilter) return false;
    if (!hasSearch) return true;
    return (conn.metadata.host || '').toLowerCase().includes(q) ||
      (conn.metadata.destinationIP || '').toLowerCase().includes(q) ||
      (conn.metadata.process || '').toLowerCase().includes(q) ||
      (conn.rule || '').toLowerCase().includes(q) ||
      (conn.rulePayload || '').toLowerCase().includes(q) ||
      (conn.chains || []).join(' ').toLowerCase().includes(q);
  });

  if (sortBy === 'time') {
    return filtered.map((conn) => ({ conn, time: new Date(conn.start).getTime() }))
      .sort((a, b) => b.time - a.time)
      .map(({ conn }) => conn);
  }
  return filtered.sort((a, b) => {
    if (sortBy === 'download') return b.download - a.download;
    if (sortBy === 'upload') return b.upload - a.upload;
    const hostA = a.metadata.host || a.metadata.destinationIP || '';
    const hostB = b.metadata.host || b.metadata.destinationIP || '';
    return hostA.localeCompare(hostB);
  });
}
