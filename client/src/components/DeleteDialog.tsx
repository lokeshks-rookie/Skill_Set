'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { CircleAlert, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';

export function DeleteDialog() {
  const deleteDialog = useStore((s) => s.deleteDialog);
  const closeDeleteDialog = useStore((s) => s.closeDeleteDialog);
  const deleteNodeAction = useStore((s) => s.deleteNode);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!deleteDialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDeleteDialog();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [deleteDialog, closeDeleteDialog]);

  const handleDelete = useCallback(async () => {
    if (!deleteDialog) return;
    setDeleting(true);
    try {
      await deleteNodeAction(deleteDialog.nodeId);
      closeDeleteDialog();
    } catch {
      // Error toast shown by store
    } finally {
      setDeleting(false);
    }
  }, [deleteDialog, deleteNodeAction, closeDeleteDialog]);

  if (!deleteDialog) return null;

  const totalNodes = 1 + deleteDialog.descendantCount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
    >
      {/* Backdrop */}
      <div
        className="animate-backdrop absolute inset-0 bg-canvas/[0.72]"
        onClick={closeDeleteDialog}
      />

      {/* Outer shell */}
      <div className="animate-modal relative z-10 w-[440px] max-w-full rounded-[var(--radius-shell)] border border-line bg-canvas p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CircleAlert
              size={20}
              strokeWidth={1.5}
              absoluteStrokeWidth
              className="text-danger"
            />
            <h2
              id="delete-dialog-title"
              className="text-[28px] leading-[32px] font-semibold tracking-[-0.01em] text-text-1"
            >
              Delete {deleteDialog.label}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDeleteDialog}
            aria-label="Close dialog"
            className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-pill)] text-text-2 transition-colors duration-150 hover:bg-surface-2 hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <X size={20} strokeWidth={1.5} absoluteStrokeWidth />
          </button>
        </div>

        {/* Inner panel */}
        <div className="rounded-[var(--radius-panel)] bg-surface-1 p-6">
          <p className="text-[19px] leading-[26px] font-medium text-text-3">
            This will permanently remove{' '}
            <span className="font-semibold text-text-1">{deleteDialog.label}</span>
            {deleteDialog.descendantCount > 0
              ? ` and ${deleteDialog.descendantCount} descendant${deleteDialog.descendantCount === 1 ? '' : 's'} (${totalNodes} nodes total)`
              : ' (1 node total)'}
            .
          </p>
        </div>

        {/* Footer */}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={closeDeleteDialog}
            className="h-12 rounded-[var(--radius-pill)] bg-line px-6 text-[18px] leading-none font-semibold text-text-1 transition-colors duration-150 hover:bg-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className={cn(
              'h-12 rounded-[var(--radius-pill)] px-6 text-[18px] leading-none font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              deleting
                ? 'cursor-not-allowed bg-line text-mute'
                : 'bg-danger text-canvas hover:opacity-90',
            )}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
