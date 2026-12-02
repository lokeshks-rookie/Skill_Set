'use client';

import React from 'react';
import { useReactFlow } from '@xyflow/react';
import { Plus, Minus, Maximize, Layers } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';

export function CanvasControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const minimapVisible = useStore((s) => s.minimapVisible);
  const toggleMinimap = useStore((s) => s.toggleMinimap);

  return (
    <div
      aria-label="Canvas controls"
      className="fixed bottom-6 left-8 z-20 flex flex-col gap-2 max-md:left-4"
    >
      <button
        type="button"
        onClick={() => zoomIn({ duration: 200 })}
        aria-label="Zoom in"
        className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-pill)] border border-line bg-surface-1 text-text-2 transition-colors duration-150 hover:border-line-strong hover:bg-surface-2 hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Plus size={20} strokeWidth={1.5} absoluteStrokeWidth />
      </button>

      <button
        type="button"
        onClick={() => zoomOut({ duration: 200 })}
        aria-label="Zoom out"
        className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-pill)] border border-line bg-surface-1 text-text-2 transition-colors duration-150 hover:border-line-strong hover:bg-surface-2 hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Minus size={20} strokeWidth={1.5} absoluteStrokeWidth />
      </button>

      <button
        type="button"
        onClick={() => fitView({ duration: 300, padding: 0.25 })}
        aria-label="Fit view"
        className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-pill)] border border-line bg-surface-1 text-text-2 transition-colors duration-150 hover:border-line-strong hover:bg-surface-2 hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Maximize size={20} strokeWidth={1.5} absoluteStrokeWidth />
      </button>

      <button
        type="button"
        onClick={toggleMinimap}
        aria-label={minimapVisible ? 'Hide minimap' : 'Show minimap'}
        aria-pressed={minimapVisible}
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded-[var(--radius-pill)] border bg-surface-1 transition-colors duration-150 hover:bg-surface-2 hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          minimapVisible
            ? 'border-accent text-text-1'
            : 'border-line text-text-2 hover:border-line-strong',
        )}
      >
        <Layers size={20} strokeWidth={1.5} absoluteStrokeWidth />
      </button>
    </div>
  );
}
