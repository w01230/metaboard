import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Workflow } from 'lucide-react';
import { buildRuleFlow, selectMostFrequentRecentRoute } from '../../utils/ruleFlow';
import { formatBytes } from '../../utils/format';
import type { ConnectionItem } from '../../types/api';

// Keep React Flow and its stylesheet out of the disconnected and empty states.
const RuleFlowCanvas = lazy(() => import('./RuleFlowCanvas').catch((error) => {
  // A stale asset URL after deployment should not take down the dashboard.
  console.error('规则链路图加载失败', error);
  return { default: () => <div className="overview-flow-empty" role="alert">链路图加载失败，请刷新页面重试。</div> };
}));

interface RuleFlowPanelProps {
  connections: ConnectionItem[];
  isConnected: boolean;
  demoMode: boolean;
}

export function RuleFlowPanel({ connections, isConnected, demoMode }: RuleFlowPanelProps) {
  const recentRoute = useMemo(() => selectMostFrequentRecentRoute(connections), [connections]);
  const flow = useMemo(() => buildRuleFlow(recentRoute.connections), [recentRoute]);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!fullscreen) return;
    const before = document.body.style.overflow;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setFullscreen(false); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', escape);
    return () => { document.body.style.overflow = before; window.removeEventListener('keydown', escape); };
  }, [fullscreen]);

  const online = isConnected || demoMode;
  const hasSnapshot = online && connections.length > 0;
  const hasFlow = hasSnapshot && recentRoute.frequency > 0 && flow.nodes.length > 0 && flow.edges.length > 0;

  return <div className={fullscreen ? 'overview-flow-fullscreen' : ''}>
    <section className="overview-full-card overview-rule-flow-card" aria-labelledby="overview-rule-flow-title">
      <div className="panel-header-bar overview-flow-header">
        <div className="panel-header-left">
          <Workflow size={19} className="panel-header-icon" aria-hidden="true" />
          <h2 id="overview-rule-flow-title" className="panel-heading-title">规则链路</h2>
          {demoMode && <span className="demo-tag-pill">【仿真】</span>}
        </div>
        {hasSnapshot && <span className="overview-flow-observed">最近 {recentRoute.sampledCount} 条活动连接中，该链路出现 {recentRoute.frequency} 次</span>}
      </div>
      {hasFlow ? <div className="overview-flow-canvas">
        <Suspense fallback={<div className="overview-flow-empty" role="status">正在加载链路图…</div>}>
          <RuleFlowCanvas flow={flow} fullscreen={fullscreen} onToggleFullscreen={() => setFullscreen(value => !value)} />
        </Suspense>
        <ul className="sr-only" aria-label="观察到的规则链路摘要">{flow.edges.map((edge) => {
          const source = flow.nodes.find((node) => node.id === edge.source);
          const target = flow.nodes.find((node) => node.id === edge.target);
          return source && target ? <li key={edge.id}>{source.label} → {target.label}，{edge.ids.length} 条连接，下载 {formatBytes(edge.download)}，上传 {formatBytes(edge.upload)}</li> : null;
        })}</ul>
      </div> : <div className="overview-flow-empty" role="status">
        {!online
          ? '控制器未连接，暂无当前活动连接链路。'
          : !connections.length
            ? '暂无活动连接，等待当前活动快照。'
            : !recentRoute.frequency
              ? `最近 ${recentRoute.sampledCount} 条活动连接中没有包含完整 chains 的可展示链路。`
              : '最近活动连接中没有可展示的完整链路。'}
      </div>}
    </section>
  </div>;
}
