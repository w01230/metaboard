import { describe, expect, it, vi } from 'vitest';
import type { ConnectionItem, RuleItem } from '../types/api';
import { deriveConnections, filterRules, getRuleTypes, type ConnectionSort, type NetworkFilter } from '../utils/listDerivations';

const rules: RuleItem[] = [
  { type: 'DOMAIN', payload: 'Example.com', proxy: 'Alpha' },
  { type: 'IP-CIDR', payload: '1.2.3.0/24', proxy: 'Beta' },
  { type: 'DOMAIN', payload: '', proxy: 'DIRECT' },
];

function connection(id: string, overrides: Partial<ConnectionItem> = {}): ConnectionItem {
  return { id, metadata: { network: 'TCP', type: '', sourceIP: '', destinationIP: '1.2.3.4', sourcePort: '', destinationPort: '', host: 'example.com', process: 'Browser' },
    download: 10, upload: 10, start: '2024-01-01T00:00:00Z', chains: ['Proxy', 'DIRECT'], rule: 'DOMAIN', rulePayload: 'example', ...overrides };
}

describe('list derivations', () => {
  it('preserves rule type order, search fields, type filter and whitespace semantics', () => {
    const before = structuredClone(rules);
    expect(getRuleTypes(rules)).toEqual(['DOMAIN', 'IP-CIDR']);
    for (const query of ['example', 'ALPHA', 'domain']) expect(filterRules(rules, 'ALL', query)).toContain(rules[0]);
    expect(filterRules(rules, 'DOMAIN', 'direct')).toEqual([rules[2]]);
    expect(filterRules(rules, 'IP-CIDR', 'example')).toEqual([]);
    expect(filterRules(rules, 'ALL', '   ')).toEqual(rules);
    expect(filterRules(rules, 'ALL', ' example ')).toEqual([]);
    expect(rules).toEqual(before);
  });

  it('matches original filtering and all stable sorts without mutating input', () => {
    const items = [connection('a'), connection('b', { download: 20, upload: 3, start: '2025-01-01', metadata: { ...connection('x').metadata, network: 'udp', host: '', destinationIP: '2.2.2.2', process: 'curl' }, rule: 'IP-CIDR', rulePayload: 'special', chains: ['Other'] }), connection('c'), connection('d', { start: 'invalid' })];
    const before = structuredClone(items);
    const original = (network: NetworkFilter, search: string, sort: ConnectionSort) => items.filter((c) => {
      if (network !== 'all' && c.metadata.network.toLowerCase() !== network) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return [c.metadata.host, c.metadata.destinationIP, c.metadata.process, c.rule, c.rulePayload, (c.chains || []).join(' ')].some((s) => (s || '').toLowerCase().includes(q));
    }).sort((a, b) => sort === 'download' ? b.download - a.download : sort === 'upload' ? b.upload - a.upload : sort === 'time' ? new Date(b.start).getTime() - new Date(a.start).getTime() : (a.metadata.host || a.metadata.destinationIP || '').localeCompare(b.metadata.host || b.metadata.destinationIP || ''));
    for (const network of ['all', 'tcp', 'udp'] as const) for (const query of ['', '  ', ' example ', 'EXAMPLE', '2.2.2.2', 'browser', 'ip-cidr', 'special', 'proxy', 'missing']) for (const sort of ['download', 'upload', 'time', 'host'] as const) {
      expect(deriveConnections(items, network, query, sort)).toEqual(original(network, query, sort));
    }
    for (const sort of ['download', 'upload', 'time', 'host'] as const) {
      expect(deriveConnections([items[0], items[2]], 'all', '', sort)).toEqual([items[0], items[2]]);
    }
    expect(items).toEqual(before);
  });

  it('parses time once per filtered connection only for time sorting at scale', () => {
    const items = Array.from({ length: 10000 }, (_, i) => connection(String(i), { start: new Date(1700000000000 + i * 1000).toISOString() }));
    const spy = vi.spyOn(Date.prototype, 'getTime');
    try {
      deriveConnections(items, 'all', '', 'download');
      expect(spy).toHaveBeenCalledTimes(0);
      const result = deriveConnections(items, 'all', '', 'time');
      expect(spy).toHaveBeenCalledTimes(items.length);
      expect(result[0]).toBe(items[9999]);
      expect(result[9999]).toBe(items[0]);
    } finally { spy.mockRestore(); }
  });
});
