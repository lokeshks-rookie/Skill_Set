export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function debounce<T extends (...args: Parameters<T>) => void>(
  fn: T,
  ms: number,
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      fn(...args);
      timer = null;
    }, ms);
  };
}

export function generateId(): string {
  return `temp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

import type { SkillNode } from '@skillset/shared';
import type { Edge } from '@xyflow/react';

export function buildEdges(nodes: SkillNode[]): Edge[] {
  const edges: Edge[] = [];
  for (const node of nodes) {
    if (node.parentId) {
      edges.push({
        id: `e-${node.parentId}-${node._id}`,
        source: node.parentId,
        target: node._id,
        type: 'default',
        animated: false,
        style: { stroke: 'var(--color-line)', strokeWidth: 1 },
      });
    }
  }
  return edges;
}
