import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProxyItem } from '../types/api';
import { ProxiesView } from '../components/proxies/ProxiesView';
import { ProxyGroupIcon } from '../components/common/ProxyGroupIcon';

const state = vi.hoisted(() => ({
  proxies: {} as Record<string, ProxyItem>,
  compact: true,
  demoMode: false,
  overrides: {} as Record<string, boolean>,
}));

vi.mock('../context/ControllerContext', () => ({
  useController: () => ({ proxies: state.proxies, status: 'connected', hideGlobal: false, demoMode: state.demoMode }),
}));
vi.mock('../components/common/Toast', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../utils/proxyPersistence', () => ({
  getStoredProxiesIsCompact: () => state.compact,
  getStoredProxiesGroupOverrides: () => state.overrides,
  setStoredProxiesIsCompact: vi.fn(),
  setStoredProxiesGroupOverrides: vi.fn(),
}));

function renderGroup(group: ProxyItem) {
  state.proxies = {
    [group.name]: group,
    ...Object.fromEntries([
      ['HK-01', 45], ['US-01', 180], ['JP-01', 350],
      ['SG-01', 0], ['GB-01', undefined], ['中继 01', 210],
    ].map(([name, delay]) => [name, {
      name, type: 'Shadowsocks',
      history: delay === undefined ? [] : [{ time: '2024-01-01T00:00:00Z', delay }],
    }])),
  };
  return renderToStaticMarkup(<ProxiesView />);
}

function compactButton(html: string, name: string) {
  const buttons = html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) ?? [];
  const button = buttons.find((item) =>
    item.includes('compact-node-btn') && item.includes(`aria-label="${name}, 延迟:`)
  );
  expect(button, `compact button for ${name}`).toBeDefined();
  return button!;
}

describe('ProxiesView compact rendering', () => {
  const nodes = ['HK-01', 'US-01', 'JP-01', 'SG-01', 'GB-01'];
  beforeEach(() => {
    state.compact = true;
    state.demoMode = false;
    state.overrides = {};
  });

  it('renders Selector selection, accessibility, tooltips and all five latency rings', () => {
    const html = renderGroup({ name: 'Group', type: 'Selector', now: 'HK-01', all: nodes });
    for (const [name, level, text] of [
      ['HK-01', 'fast', '45 ms'],
      ['US-01', 'medium', '180 ms'],
      ['JP-01', 'slow', '350 ms'],
      ['SG-01', 'timeout', '超时'],
      ['GB-01', 'untested', '未测速'],
    ]) {
      const button = compactButton(html, name);
      const selected = name === 'HK-01';
      expect(button).toContain(`compact-flag-ring ring-${level}`);
      expect(button).toContain('compact-node-flag');
      expect(button).toContain(`aria-selected="${selected}"`);
      expect(button).toContain(`aria-pressed="${selected}"`);
      expect(button).toContain(`aria-label="${name}, 延迟: ${text}${selected ? ', 当前已选择' : ''}"`);
      expect(button).toContain(`data-tooltip="${name} (${text})${selected ? ' [当前已选]' : ''}"`);
      expect(button.includes('active-selected')).toBe(selected);
      expect(button.includes('active-route')).toBe(selected);
      expect(button).not.toMatch(/\sdisabled(?:=""|(?=[\s>]))/);
    }
  });

  it('keeps the selected unknown-region flag inside its measured latency ring', () => {
    const html = renderGroup({ name: 'Group', type: 'Selector', now: '中继 01', all: ['中继 01', 'HK-01', 'Missing'] });
    const button = compactButton(html, '中继 01 · 地区未识别');
    expect(button).toContain('unknown-region-flag');
    expect(button).toContain('width="14"');
    expect(button).toContain('active-route');
    expect(button).toContain('ring-medium');
    expect(button).toContain('data-tooltip="中继 01 · 地区未识别 (210 ms) [当前已选]"');
    expect(compactButton(html, 'HK-01')).toContain('/flags/circle/hk.svg');
    expect(compactButton(html, 'Missing')).toContain('circular-flag-globe');
    expect(html.match(/unknown-region-flag/g)).toHaveLength(1);
  });

  it.each([
    ['直连', 'Direct', 'direct'],
    ['REJECT', 'Reject', 'reject'],
    ['优选', 'URLTest', 'auto'],
    ['备用', 'Fallback', 'fallback'],
    ['选择', 'Selector', 'select'],
    ['GLOBAL', 'Selector', 'global'],
  ])('renders %s with the regional group flag dimensions, even in the overview', (name, type, icon) => {
    const html = renderToStaticMarkup(
      <ProxyGroupIcon group={{ name, type }} className="group-flag-inline" fallbackSize={18} />
    );
    expect(html).toContain('proxy-group-rect-flag');
    expect(html).toContain(`strategy-${icon}-flag`);
    expect(html).toContain('width="20" height="15"');
    expect(html).not.toContain('circular-flag-img');
  });

  it('shows strategy icons for the displayed entries, not the regions of their active leaves', () => {
    state.proxies = {
      GLOBAL: { name: 'GLOBAL', type: 'Selector', now: 'Group', all: ['Group'] },
      Group: { name: 'Group', type: 'Selector', now: '优选', all: ['本地', '优选', '备用', '香港优选', 'REJECT'] },
      本地: { name: '本地', type: 'Direct' },
      优选: { name: '优选', type: 'URLTest', all: ['JP-01'], now: 'JP-01' },
      备用: { name: '备用', type: 'Fallback', all: ['JP-01'], now: 'JP-01' },
      香港优选: { name: '香港优选', type: 'URLTest', all: ['JP-01'], now: 'JP-01' },
      'JP-01': { name: 'JP-01', type: 'Trojan', history: [{ time: '', delay: 210 }] },
      REJECT: { name: 'REJECT', type: 'Reject' },
    };
    const html = renderToStaticMarkup(<ProxiesView />);
    expect(compactButton(html, 'Group')).toContain('circular-flag-img strategy-select-flag');
    expect(compactButton(html, 'Group')).toContain('width="14" height="14"');
    expect(html).toContain('proxy-group-rect-flag strategy-global-flag group-flag-icon');
    expect(compactButton(html, '本地')).toContain('strategy-direct-flag');
    expect(compactButton(html, '优选')).toContain('strategy-auto-flag');
    expect(compactButton(html, '优选')).toContain('ring-medium');
    expect(compactButton(html, '备用')).toContain('strategy-fallback-flag');
    expect(compactButton(html, '香港优选')).toContain('/flags/circle/hk.svg');
    expect(compactButton(html, 'REJECT')).toContain('circular-flag-img strategy-reject-flag');
    expect(compactButton(html, 'REJECT')).toContain('ring-untested');
    expect(html).toContain('strategy-auto-flag group-flag-icon');
    expect(html).toContain('strategy-fallback-flag group-flag-icon');
    expect(html).toContain('/flags/rect/hk.svg');
    expect(html).not.toContain('地区未识别');
  });

  it('displays the same flag on expanded cards without renaming the test target', () => {
    state.compact = false;
    const html = renderGroup({ name: 'Group', type: 'Selector', now: '中继 01', all: ['中继 01'] });
    expect(html).toMatch(/<img\b(?=[^>]*unknown-region-flag)(?=[^>]*width="16")/);
    expect(html).toContain('data-tooltip="中继 01 · 地区未识别"');
    expect(html).toContain('aria-label="测速 中继 01"');
  });

  it('emphasizes the current route rather than a timed-out fixed URLTest node', () => {
    const html = renderGroup({ name: 'Auto', type: 'URLTest', fixed: 'SG-01', now: 'US-01', all: nodes });
    const fixed = compactButton(html, 'SG-01');
    const fallback = compactButton(html, 'US-01');
    expect(fixed).toContain('aria-selected="true"');
    expect(fixed).toContain('aria-pressed="true"');
    expect(fixed).toContain('aria-label="SG-01, 延迟: 超时, 已固定选择"');
    expect(fixed).toContain('data-tooltip="SG-01 (超时) [已固定选定] (暂由 US-01 回退转发)"');
    expect(fixed).toContain('ring-timeout');
    expect(fixed).not.toContain('active-route');
    expect(fallback).toContain('aria-selected="false"');
    expect(fallback).toContain('aria-pressed="false"');
    expect(fallback).not.toContain('active-selected');
    expect(fallback).toContain('active-route');
    expect(fallback).toContain('ring-medium');
    expect(fallback).toContain('aria-label="US-01, 延迟: 180 ms, 当前转发"');
    expect(html).toContain('已固定: SG-01 (当前回退: US-01)');
    expect(html).toContain('class="node-latency-tag latency-medium" data-tooltip="当前转发「US-01」延迟: 180 ms"');
  });

  it.each(['URLTest', 'Fallback'])('warns that testing a fixed %s clears the fixed node', (type) => {
    const html = renderGroup({ name: 'Auto', type, fixed: 'HK-01', now: 'HK-01', all: nodes });
    const button = (html.match(/<button\b[^>]*group-test-btn[^>]*>/g) ?? [])[0];
    expect(button).toContain('data-tooltip="测速「Auto」（将取消固定节点）"');
    expect(button).toContain('aria-label="测速「Auto」（将取消固定节点）"');
  });

  it.each(['URLTest', 'Fallback'])('does not warn about clearing a fixed %s in demo mode', (type) => {
    state.demoMode = true;
    const html = renderGroup({ name: 'Auto', type, fixed: 'HK-01', now: 'HK-01', all: nodes });
    const button = (html.match(/<button\b[^>]*group-test-btn[^>]*>/g) ?? [])[0];
    expect(button).toContain('data-tooltip="测速「Auto」"');
    expect(button).toContain('aria-label="测速「Auto」"');
    expect(button).not.toContain('将取消固定节点');
  });

  it('renders automatic groups as disabled readonly nodes without aria-pressed', () => {
    const html = renderGroup({ name: 'Fallback', type: 'Fallback', now: 'HK-01', all: nodes });
    const selected = compactButton(html, 'HK-01');
    const unselected = compactButton(html, 'US-01');
    for (const button of [selected, unselected]) {
      expect(button).toContain('readonly-node');
      expect(button).toMatch(/\sdisabled(?:=""|(?=[\s>]))/);
      expect(button).not.toContain('aria-pressed=');
    }
    expect(selected).toContain('aria-selected="true"');
    expect(unselected).toContain('aria-selected="false"');
  });

  it.each(['global expanded layout', 'expanded group override'])('omits compact nodes in %s', (mode) => {
    state.compact = mode !== 'global expanded layout';
    state.overrides = state.compact ? { Group: true } : {};
    const html = renderGroup({ name: 'Group', type: 'Selector', now: 'HK-01', all: nodes });
    expect(html).toContain('proxy-nodes-grid');
    expect(html).toContain('node-card-select');
    expect(html).not.toContain('compact-node-btn');
    expect(html).not.toContain('compact-flag-ring');
  });
});
