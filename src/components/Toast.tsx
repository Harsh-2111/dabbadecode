/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-4 right-4 z-50 flex flex-col gap-2 w-auto max-w-sm pointer-events-none sm:bottom-5 sm:left-auto sm:right-5 sm:w-full"
      role="region"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl bg-white shadow-lg border text-sm transition-all animate-in fade-in slide-in-from-bottom-2 ${
              isSuccess
                ? 'border-[#2FA66A]/30 text-[#1F2A44]'
                : isError
                ? 'border-[#E5484D]/30 text-[#1F2A44]'
                : 'border-[#1F2A44]/15 text-[#1F2A44]'
            }`}
          >
            {isSuccess && <CheckCircle2 className="w-4 h-4 text-[#2FA66A] shrink-0 mt-0.5" />}
            {isError && <AlertCircle className="w-4 h-4 text-[#E5484D] shrink-0 mt-0.5" />}
            {!isSuccess && !isError && <Info className="w-4 h-4 text-[#2F6FED] shrink-0 mt-0.5" />}

            <div className="flex-1 text-xs leading-relaxed">{toast.message}</div>

            <button
              onClick={() => onDismiss(toast.id)}
              className="text-[#1F2A44]/40 hover:text-[#1F2A44] transition-colors p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
