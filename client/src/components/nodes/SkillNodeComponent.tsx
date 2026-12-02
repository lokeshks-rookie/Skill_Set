'use client';

import React, { useCallback } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { NodeProps, Node } from '@xyflow/react';
import { ImagePlus, ChevronDown, ChevronRight } from 'lucide-react';
import type { SkillNode } from '@skillset/shared';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { TiltCard } from '@/components/ui/tilt-card';

export type SkillNodeData = {
  node: SkillNode;
  childCount: number;
  isLoneRoot: boolean;
  isHighlighted: boolean;
};

export type SkillFlowNode = Node<SkillNodeData, 'skillNode'>;

function SkillNodeInner({ data, selected }: NodeProps<SkillFlowNode>) {
  const { node, childCount, isLoneRoot, isHighlighted } = data;
  const updateNode = useStore((s) => s.updateNode);
  const setHoveredNode = useStore((s) => s.setHoveredNode);

  const isRoot = node.type === 'root';
  const isNetwork = node.type === 'network';

  const handleCollapseToggle = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      updateNode(node._id, { collapsed: !node.collapsed });
    },
    [node._id, node.collapsed, updateNode],
  );

  const borderColor = selected
    ? 'border-accent'
    : isRoot
      ? 'border-text-3'
      : 'border-line';

  return (
    <div
      onMouseEnter={() => setHoveredNode(node._id)}
      onMouseLeave={() => setHoveredNode(null)}
      className={cn(
        'animate-node-appear group relative',
        isRoot
          ? 'h-[308px] w-[250px] max-md:h-[248px] max-md:w-[200px]'
          : 'h-[260px] w-[208px] max-md:h-[208px] max-md:w-[164px]',
      )}
    >
      {/* Hidden connection ports (no visible handle dots) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!pointer-events-none !h-0 !w-0 !border-0 !bg-transparent !opacity-0"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        className="!pointer-events-none !h-0 !w-0 !border-0 !bg-transparent !opacity-0"
      />

      {/* Empty-state subtle radiating lines around lone root */}
      {isRoot && isLoneRoot && (
        <svg
          aria-hidden="true"
          className="animate-root-radiate pointer-events-none absolute -inset-24 -z-10 h-[calc(100%+192px)] w-[calc(100%+192px)] text-line"
          viewBox="0 0 400 400"
          fill="none"
        >
          <circle cx="200" cy="200" r="145" stroke="currentColor" strokeWidth="1" />
          <circle cx="200" cy="200" r="185" stroke="currentColor" strokeWidth="1" strokeDasharray="4 8" />
          <line x1="200" y1="8" x2="200" y2="52" stroke="currentColor" strokeWidth="1" />
          <line x1="200" y1="348" x2="200" y2="392" stroke="currentColor" strokeWidth="1" />
          <line x1="8" y1="200" x2="52" y2="200" stroke="currentColor" strokeWidth="1" />
          <line x1="348" y1="200" x2="392" y2="200" stroke="currentColor" strokeWidth="1" />
        </svg>
      )}

      <TiltCard
        tiltLimit={12}
        scale={1.04}
        perspective={1200}
        effect="evade"
        spotlight
        className={cn(
          'flex h-full w-full flex-col rounded-[var(--radius-card)] border bg-surface-1 transition-colors duration-150',
          borderColor,
          'hover:border-line-strong hover:bg-surface-2',
          selected && '!border-accent',
          isHighlighted && 'animate-search-pulse',
        )}
      >
        {/* Corner ticks for network nodes (signals "folder") */}
        {isNetwork && (
          <>
            <svg
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute top-0 left-0 z-20 transition-colors duration-150',
                selected ? 'text-accent' : 'text-text-2 group-hover:text-accent',
              )}
              width="12"
              height="12"
              viewBox="0 0 12 12"
            >
              <path d="M0.5 12 V0.5 H12" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>
            <svg
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute top-0 right-0 z-20 transition-colors duration-150',
                selected ? 'text-accent' : 'text-text-2 group-hover:text-accent',
              )}
              width="12"
              height="12"
              viewBox="0 0 12 12"
            >
              <path d="M11.5 12 V0.5 H0" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>
            <svg
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute bottom-0 left-0 z-20 transition-colors duration-150',
                selected ? 'text-accent' : 'text-text-2 group-hover:text-accent',
              )}
              width="12"
              height="12"
              viewBox="0 0 12 12"
            >
              <path d="M0.5 0 V11.5 H12" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>
            <svg
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute right-0 bottom-0 z-20 transition-colors duration-150',
                selected ? 'text-accent' : 'text-text-2 group-hover:text-accent',
              )}
              width="12"
              height="12"
              viewBox="0 0 12 12"
            >
              <path d="M11.5 0 V11.5 H0" fill="none" stroke="currentColor" strokeWidth="1" />
            </svg>
          </>
        )}

        {/* Top 3/4th: Image section covering top to bottom of the upper 75% */}
        <div className="relative h-3/4 w-full shrink-0 overflow-hidden bg-surface-2">
          {/* Top badges */}
          {isRoot && (
            <div className="pointer-events-none absolute top-3 right-3 left-3 z-20 flex items-center justify-between">
              <span className="rounded-[var(--radius-pill)] border border-line bg-canvas/85 px-2.5 py-0.5 text-[14px] leading-[18px] font-semibold tracking-[0.08em] text-text-2 uppercase">
                Root
              </span>
              {childCount > 0 && (
                <span className="rounded-[var(--radius-pill)] border border-line bg-canvas/85 px-2.5 py-0.5 text-[14px] leading-[18px] font-semibold tracking-[0.08em] text-text-2 uppercase">
                  {childCount}
                </span>
              )}
            </div>
          )}

          {isNetwork && childCount > 0 && (
            <div className="absolute top-2.5 right-2.5 left-2.5 z-20 flex items-center justify-between">
              <span className="rounded-[var(--radius-pill)] border border-line bg-canvas/85 px-2.5 py-0.5 text-[14px] leading-[18px] font-semibold tracking-[0.08em] text-text-2 uppercase">
                {childCount}
              </span>
              <button
                type="button"
                onClick={handleCollapseToggle}
                className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-pill)] border border-line bg-canvas/85 text-text-2 transition-colors duration-150 hover:bg-line hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                aria-label={node.collapsed ? `Expand ${node.label}` : `Collapse ${node.label}`}
              >
                {node.collapsed ? (
                  <ChevronRight size={18} strokeWidth={1.5} absoluteStrokeWidth />
                ) : (
                  <ChevronDown size={18} strokeWidth={1.5} absoluteStrokeWidth />
                )}
              </button>
            </div>
          )}

          {/* Media content filling the 3/4 section */}
          {node.imageUrl ? (
            <img
              src={node.imageUrl}
              alt={node.label}
              className={cn(
                'h-full w-full object-cover transition-all duration-150',
                selected ? 'grayscale-0' : 'grayscale group-hover:grayscale-0',
              )}
            />
          ) : isRoot ? (
            <div className="flex h-full w-full items-center justify-center bg-surface-1">
              <svg
                aria-hidden="true"
                width="76"
                height="76"
                viewBox="0 0 64 64"
                fill="none"
                className="text-line-strong"
              >
                <circle cx="32" cy="32" r="24" stroke="currentColor" strokeWidth="1" />
                <circle cx="32" cy="32" r="10" stroke="currentColor" strokeWidth="1" />
                <circle cx="32" cy="8" r="2.5" fill="currentColor" />
                <circle cx="53" cy="44" r="2.5" fill="currentColor" />
                <circle cx="11" cy="44" r="2.5" fill="currentColor" />
              </svg>
            </div>
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-surface-1 text-mute">
              <ImagePlus size={28} strokeWidth={1.5} absoluteStrokeWidth />
            </div>
          )}
        </div>

        {/* Bottom 1/4th: Text section */}
        <div className="relative z-20 flex h-1/4 w-full shrink-0 items-center border-t border-line bg-surface-1 px-4 py-2 transition-colors duration-150 group-hover:bg-surface-2">
          <p
            className={cn(
              'line-clamp-2 w-full text-left font-semibold text-text-1',
              isRoot
                ? 'text-[24px] leading-[28px] tracking-[-0.01em] max-md:text-[20px] max-md:leading-[24px]'
                : 'text-[20px] leading-[22px] max-md:text-[17px] max-md:leading-[20px]',
            )}
          >
            {node.label}
          </p>
        </div>
      </TiltCard>
    </div>
  );
}

export const SkillNodeComponent = React.memo(SkillNodeInner);
