'use client';

import React from 'react';
import { CircleAlert, Check, X } from 'lucide-react';
import type { Toast as ToastData } from '@/store/useStore';
import { useStore } from '@/store/useStore';

interface ToastProps {
  toast: ToastData;
}

export function Toast({ toast }: ToastProps) {
  const removeToast = useStore((s) => s.removeToast);

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className="animate-toast-in pointer-events-auto flex items-center gap-3 rounded-[var(--radius-pill)] bg-line px-4 py-2.5 text-[16px] leading-[22px] font-medium text-text-1"
    >
      {toast.type === 'error' ? (
        <CircleAlert
          size={16}
          strokeWidth={1.5}
          absoluteStrokeWidth
          className="shrink-0 text-danger"
        />
      ) : (
        <Check
          size={16}
          strokeWidth={1.5}
          absoluteStrokeWidth
          className="shrink-0 text-accent"
        />
      )}
      <span>{toast.message}</span>
      <button
        type="button"
        onClick={() => removeToast(toast.id)}
        aria-label="Dismiss notification"
        className="ml-1 flex h-6 w-6 items-center justify-center rounded-[var(--radius-pill)] text-text-2 transition-colors hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <X size={16} strokeWidth={1.5} absoluteStrokeWidth />
      </button>
    </div>
  );
}
