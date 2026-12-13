import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RuleFlowPanel } from '../components/overview/RuleFlowPanel';
import { createInitialDemoConnections } from '../services/demoData';

describe('RuleFlowPanel before the interactive canvas loads', () => {
  const connections = createInitialDemoConnections();

  it.each([
    { isConnected: false, items: connections, message: '控制器未连接' },
    { isConnected: true, items: [], message: '暂无活动连接' },
    { isConnected: true, items: [{ ...connections[0], chains: [] }], message: '没有包含完整 chains' },
  ])('renders the status without a canvas: $message', ({ isConnected, items, message }) => {
    const html = renderToStaticMarkup(
      <RuleFlowPanel connections={items} isConnected={isConnected} demoMode={false} />
    );
    expect(html).toContain(message);
    expect(html).not.toContain('overview-flow-canvas');
  });

  it('keeps the header and route summary available while the demo graph loads', () => {
    const html = renderToStaticMarkup(
      <RuleFlowPanel connections={connections} isConnected={false} demoMode />
    );
    expect(html).toContain('该链路出现');
    expect(html).toContain('正在加载链路图');
    expect(html).toContain('观察到的规则链路摘要');
    expect(html).toContain('→');
  });
});
