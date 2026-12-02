'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { X, ImagePlus, LoaderCircle, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { uploadImage } from '@/lib/api';
import { compressImage } from '@/lib/imageCompression';

export function AddEditModal() {
  const modal = useStore((s) => s.modal);
  const closeModal = useStore((s) => s.closeModal);
  const createNode = useStore((s) => s.createNode);
  const updateNodeAction = useStore((s) => s.updateNode);
  const getNodeById = useStore((s) => s.getNodeById);
  const addToast = useStore((s) => s.addToast);

  const editNode = modal?.nodeId ? getNodeById(modal.nodeId) : null;
  const parentNode = modal?.parentId ? getNodeById(modal.parentId) : null;

  const [label, setLabel] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [labelError, setLabelError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (modal && !initialized.current) {
      if (modal.mode === 'edit' && editNode) {
        setLabel(editNode.label);
        setImageUrl(editNode.imageUrl || '');
        setNotes(editNode.notes || '');
      } else {
        setLabel('');
        setImageUrl('');
        setNotes('');
      }
      setLabelError('');
      initialized.current = true;
    }
    if (!modal) {
      initialized.current = false;
    }
  }, [modal, editNode]);

  useEffect(() => {
    if (!modal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [modal, closeModal]);

  const handleFileUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (file.size > 25 * 1024 * 1024) {
        addToast('File exceeds 25 MB limit', 'error');
        return;
      }

      setUploading(true);
      try {
        const optimizedFile = await compressImage(file);
        const url = await uploadImage(optimizedFile);
        setImageUrl(url);
      } catch (err) {
        addToast(err instanceof Error ? err.message : 'Upload failed', 'error');
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    },
    [addToast],
  );

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!modal) return;

      const trimmedLabel = label.trim();
      if (!trimmedLabel || trimmedLabel.length > 80) {
        setLabelError('Label must be between 1 and 80 characters.');
        return;
      }
      setLabelError('');

      setSaving(true);
      try {
        if (modal.mode === 'edit' && modal.nodeId) {
          await updateNodeAction(modal.nodeId, {
            label: trimmedLabel,
            imageUrl: imageUrl.trim(),
            notes,
          });
        } else if (modal.parentId) {
          const type = modal.mode === 'add-network' ? 'network' : 'skill';
          await createNode({
            label: trimmedLabel,
            type,
            parentId: modal.parentId,
            imageUrl: imageUrl.trim(),
            notes,
          });
        }
        closeModal();
      } catch {
        // Error toast already shown by store
      } finally {
        setSaving(false);
      }
    },
    [modal, label, imageUrl, notes, createNode, updateNodeAction, closeModal],
  );

  if (!modal) return null;

  const title =
    modal.mode === 'edit'
      ? `Edit ${editNode?.label ?? 'node'}`
      : modal.mode === 'add-network'
        ? 'Add subnetwork'
        : 'Add sub skill';

  const contextLabel =
    modal.mode === 'edit'
      ? editNode?.type
        ? `Type: ${editNode.type}`
        : undefined
      : parentNode
        ? `${modal.mode === 'add-network' ? 'Add subnetwork' : 'Add sub skill'} in ${parentNode.label}`
        : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {/* Backdrop: #131313 at 72%, no blur */}
      <div
        className="animate-backdrop absolute inset-0 bg-canvas/[0.72]"
        onClick={closeModal}
      />

      {/* Outer shell */}
      <div className="animate-modal relative z-10 w-[480px] max-w-full rounded-[var(--radius-shell)] border border-line bg-canvas p-6">
        {/* Header row */}
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="modal-title"
              className="truncate text-[28px] leading-[32px] font-semibold tracking-[-0.01em] text-text-1"
            >
              {title}
            </h2>
            {contextLabel && (
              <p className="mt-1 truncate text-[16px] leading-[22px] font-medium text-text-2">
                {contextLabel}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close modal"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-pill)] text-text-2 transition-colors duration-150 hover:bg-surface-2 hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <X size={20} strokeWidth={1.5} absoluteStrokeWidth />
          </button>
        </div>

        {/* Inner panel */}
        <form onSubmit={handleSubmit}>
          <div className="rounded-[var(--radius-panel)] bg-surface-1 p-6">
            {/* Label */}
            <div className="mb-5">
              <label
                htmlFor="node-label-input"
                className="mb-2 block text-[14px] leading-[18px] font-semibold tracking-[0.08em] text-text-2 uppercase"
              >
                Label
              </label>
              <input
                id="node-label-input"
                type="text"
                value={label}
                onChange={(e) => {
                  setLabel(e.target.value);
                  if (labelError) setLabelError('');
                }}
                maxLength={80}
                placeholder="e.g. TypeScript, Distributed Systems"
                className={cn(
                  'h-12 w-full rounded-[var(--radius-item)] border bg-surface-2 px-4 text-[19px] font-medium text-text-1 placeholder:text-mute focus:outline-2 focus:outline-offset-2 focus:outline-accent',
                  labelError ? 'border-danger' : 'border-line focus:border-accent',
                )}
                autoFocus
              />
              {labelError && (
                <p className="mt-1.5 text-[14px] font-medium text-danger">{labelError}</p>
              )}
            </div>

            {/* Image */}
            <div className="mb-5">
              <label
                htmlFor="node-image-input"
                className="mb-2 block text-[14px] leading-[18px] font-semibold tracking-[0.08em] text-text-2 uppercase"
              >
                Image
              </label>
              <div className="flex gap-3">
                <input
                  id="node-image-input"
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Paste image URL or upload…"
                  className="h-12 flex-1 rounded-[var(--radius-item)] border border-line bg-surface-2 px-4 text-[19px] font-medium text-text-1 placeholder:text-mute focus:border-accent focus:outline-2 focus:outline-offset-2 focus:outline-accent"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className={cn(
                    'flex h-12 items-center gap-2 rounded-[var(--radius-pill)] bg-line px-5 text-[18px] font-semibold text-text-1 transition-colors duration-150 hover:bg-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                    uploading && 'cursor-not-allowed text-mute hover:bg-line',
                  )}
                >
                  {uploading ? (
                    <LoaderCircle
                      size={20}
                      strokeWidth={1.5}
                      absoluteStrokeWidth
                      className="animate-spin"
                    />
                  ) : (
                    <ImagePlus size={20} strokeWidth={1.5} absoluteStrokeWidth />
                  )}
                  Upload
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>
              <p className="mt-2 text-[14px] leading-[18px] font-medium text-text-2">
                Images are automatically compressed &amp; optimized while retaining visual clarity (PNG, JPG, WebP, SVG).
              </p>

              {imageUrl && (
                <div className="mt-3 flex items-center gap-4">
                  <div className="h-20 w-20 overflow-hidden rounded-[12px] border border-line bg-canvas p-2">
                    <img
                      src={imageUrl}
                      alt="Preview"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="h-10 rounded-[var(--radius-pill)] px-3 text-[16px] font-medium text-text-2 transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    Clear image
                  </button>
                </div>
              )}
            </div>

            {/* Notes */}
            <div>
              <label
                htmlFor="node-notes-input"
                className="mb-2 block text-[14px] leading-[18px] font-semibold tracking-[0.08em] text-text-2 uppercase"
              >
                Notes
              </label>
              <textarea
                id="node-notes-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Revision notes, key concepts, references…"
                rows={4}
                className="w-full resize-none rounded-[var(--radius-item)] border border-line bg-surface-2 px-4 py-3 text-[19px] leading-[26px] font-medium text-text-1 placeholder:text-mute focus:border-accent focus:outline-2 focus:outline-offset-2 focus:outline-accent"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeModal}
              className="h-12 rounded-[var(--radius-pill)] bg-line px-6 text-[18px] leading-none font-semibold text-text-1 transition-colors duration-150 hover:bg-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !label.trim()}
              className={cn(
                'flex h-12 items-center gap-2 rounded-[var(--radius-pill)] px-6 text-[18px] leading-none font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                saving || !label.trim()
                  ? 'cursor-not-allowed bg-line text-mute'
                  : 'bg-text-1 text-canvas hover:bg-text-3 active:bg-text-2',
              )}
            >
              <span>{saving ? 'Saving…' : 'Save'}</span>
              {!saving && <ChevronRight size={16} strokeWidth={1.5} absoluteStrokeWidth />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
