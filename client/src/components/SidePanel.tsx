'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { X, ChevronRight, ImagePlus } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';

export function SidePanel() {
  const sidePanel = useStore((s) => s.sidePanel);
  const nodes = useStore((s) => s.nodes);
  const closeSidePanel = useStore((s) => s.closeSidePanel);
  const openSidePanel = useStore((s) => s.openSidePanel);
  const setSelectedNode = useStore((s) => s.setSelectedNode);
  const expandToNode = useStore((s) => s.expandToNode);
  const updateNode = useStore((s) => s.updateNode);
  const getNodeById = useStore((s) => s.getNodeById);
  const getChildren = useStore((s) => s.getChildren);
  const getAncestorPath = useStore((s) => s.getAncestorPath);

  const { setCenter } = useReactFlow();

  const node = sidePanel ? getNodeById(sidePanel.nodeId) : undefined;
  const children = node ? getChildren(node._id) : [];
  const path = node ? getAncestorPath(node._id) : [];

  const [notesDraft, setNotesDraft] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const activeNodeIdRef = useRef<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notesRef = useRef<HTMLTextAreaElement>(null);

  // Sync draft when switching selected node
  useEffect(() => {
    if (!node) {
      activeNodeIdRef.current = null;
      return;
    }
    if (activeNodeIdRef.current !== node._id) {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      activeNodeIdRef.current = node._id;
      setNotesDraft(node.notes || '');
      setSaveState('idle');
    }
  }, [node, nodes]);

  // Focus notes editor when opened via the Notes context action
  useEffect(() => {
    if (sidePanel?.focusNotes && node) {
      const id = requestAnimationFrame(() => {
        notesRef.current?.focus();
      });
      return () => cancelAnimationFrame(id);
    }
  }, [sidePanel?.nodeId, sidePanel?.focusNotes, node]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const handleNotesChange = (value: string) => {
    setNotesDraft(value);
    if (!node) return;
    const targetId = node._id;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setSaveState('saving');

    saveTimerRef.current = setTimeout(async () => {
      try {
        await updateNode(targetId, { notes: value });
        if (activeNodeIdRef.current === targetId) {
          setSaveState('saved');
        }
      } catch {
        if (activeNodeIdRef.current === targetId) {
          setSaveState('idle');
        }
      }
    }, 500);
  };

  const navigateToNode = async (targetId: string) => {
    await expandToNode(targetId);
    setSelectedNode(targetId);
    openSidePanel(targetId);
    const target = getNodeById(targetId);
    if (target) {
      setCenter(target.position.x + 100, target.position.y + 110, {
        zoom: 1,
        duration: 350,
      });
    }
  };

  if (!sidePanel || !node) return null;

  return (
    <aside
      aria-label={`Revision details for ${node.label}`}
      className={cn(
        'flex h-full w-[420px] shrink-0 flex-col border-l border-line bg-canvas',
        'max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:h-[68vh] max-md:w-full max-md:rounded-t-[var(--radius-shell)] max-md:border-t max-md:border-l-0',
      )}
    >
      {/* Mobile bottom-sheet drag handle */}
      <div className="hidden justify-center pt-3 pb-1 max-md:flex">
        <div className="h-1 w-10 rounded-[var(--radius-pill)] bg-line-strong" />
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b border-line px-8 py-6 max-md:px-6 max-md:py-4">
        <div className="min-w-0 flex-1">
          <span className="mb-1 block text-[14px] leading-[18px] font-semibold tracking-[0.08em] text-text-2 uppercase">
            {node.type}
          </span>
          <h2 className="text-[36px] leading-[40px] font-medium tracking-[-0.015em] text-text-1">
            {node.label}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => {
            closeSidePanel();
            setSelectedNode(null);
          }}
          aria-label="Close details panel"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-pill)] text-text-2 transition-colors duration-150 hover:bg-surface-2 hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <X size={20} strokeWidth={1.5} absoluteStrokeWidth />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-8 py-6 max-md:px-6">
        {/* Breadcrumb */}
        <nav aria-label="Skill path" className="mb-6 flex flex-wrap items-center gap-1.5 text-[16px] leading-[22px] font-medium text-text-2">
          {path.map((ancestor, idx) => {
            const isLast = idx === path.length - 1;
            return (
              <React.Fragment key={ancestor._id}>
                {idx > 0 && <span aria-hidden="true">/</span>}
                {isLast ? (
                  <span className="text-text-3">{ancestor.label}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigateToNode(ancestor._id)}
                    className="rounded-[4px] transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {ancestor.label}
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        {/* Image well (if image exists) */}
        {node.imageUrl ? (
          <div className="mb-6 flex h-32 w-32 items-center justify-center overflow-hidden rounded-[12px] border border-line bg-surface-1 p-3">
            <img
              src={node.imageUrl}
              alt={node.label}
              className="h-full w-full object-contain"
            />
          </div>
        ) : node.type !== 'root' ? (
          <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-[12px] border border-dashed border-line bg-surface-1 text-mute">
            <ImagePlus size={24} strokeWidth={1.5} absoluteStrokeWidth />
          </div>
        ) : null}

        {/* Notes editor */}
        <div className="mb-8">
          <div className="mb-2 flex items-center justify-between">
            <label
              htmlFor="sidepanel-notes"
              className="text-[14px] leading-[18px] font-semibold tracking-[0.08em] text-text-2 uppercase"
            >
              Revision Notes
            </label>
            <span className="text-[14px] leading-[18px] font-medium text-text-2">
              {saveState === 'saving'
                ? 'Saving…'
                : saveState === 'saved'
                  ? 'Saved'
                  : ''}
            </span>
          </div>
          <textarea
            ref={notesRef}
            id="sidepanel-notes"
            value={notesDraft}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder="Write key concepts, prompts, or revision cues…"
            rows={7}
            className="w-full max-w-[64ch] resize-y rounded-[var(--radius-panel)] border border-transparent bg-surface-1 p-4 text-[19px] leading-[26px] font-medium text-text-3 placeholder:text-mute focus:border-accent focus:outline-2 focus:outline-offset-2 focus:outline-accent"
          />
        </div>

        {/* Direct children */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[14px] leading-[18px] font-semibold tracking-[0.08em] text-text-2 uppercase">
              Direct Children ({children.length})
            </h3>
          </div>

          {children.length === 0 ? (
            <p className="border-t border-line py-4 text-[16px] leading-[22px] font-medium text-text-2">
              No direct sub-items yet. Right-click this card to add one.
            </p>
          ) : (
            <ul className="border-t border-line">
              {children.map((child) => (
                <li key={child._id} className="border-b border-line">
                  <button
                    type="button"
                    onClick={() => navigateToNode(child._id)}
                    className="flex min-h-[48px] w-full items-center justify-between gap-3 py-3 text-left transition-colors duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <div className="min-w-0">
                      <span className="block truncate text-[19px] leading-[26px] font-medium text-text-1">
                        {child.label}
                      </span>
                      <span className="block text-[14px] leading-[18px] font-semibold tracking-[0.08em] text-text-2 uppercase">
                        {child.type}
                      </span>
                    </div>
                    <ChevronRight
                      size={16}
                      strokeWidth={1.5}
                      absoluteStrokeWidth
                      className="shrink-0 text-text-2"
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
