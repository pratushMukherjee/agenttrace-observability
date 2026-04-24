'use client';

import type { SpanNode } from '@/lib/types';

interface Props {
  root: SpanNode | null;
  depth?: number;
}

export function SpanTree({ root, depth = 0 }: Props) {
  if (!root) return <div className="text-trace-muted">No root span</div>;
  const duration = root.endMs - root.startMs;
  return (
    <div data-testid="span-tree-node" style={{ paddingLeft: depth * 16 }}>
      <div className="flex items-center gap-2 text-sm">
        <span className="font-mono text-trace-accent">{root.kind}</span>
        <span className="font-medium">{root.name}</span>
        <span className="text-trace-muted">({duration}ms)</span>
        <span className={root.status === 'ok' ? 'text-emerald-400' : 'text-red-400'}>{root.status}</span>
      </div>
      {root.children.map((c) => (
        <SpanTree key={c.id} root={c} depth={depth + 1} />
      ))}
    </div>
  );
}

export default SpanTree;
