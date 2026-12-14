'use client';

import React from 'react';
import { AlertTriangle, Check, Info, X, XCircle } from 'lucide-react';
import { useDashboard } from '@/lib/dashboard/DashboardContext';
import { motion, AnimatePresence } from 'motion/react';

function renderToastIcon(toastType: string) {
  switch (toastType) {
    case 'error':
      return <XCircle size={14} aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle size={14} aria-hidden="true" />;
    case 'info':
      return <Info size={14} aria-hidden="true" />;
    default:
      return <Check size={14} aria-hidden="true" />;
  }
}

export default function ToastContainer() {
  const { toasts, removeToast } = useDashboard();

  return (
    <div
      className="cursis-toast-region"
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      aria-atomic="true"
      style={{
        position: 'fixed',
        bottom: '22px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        flexDirection: 'column-reverse',
        alignItems: 'center',
        gap: '8px',
        zIndex: 99999,
        pointerEvents: 'none',
        maxWidth: 'min(440px, calc(100vw - 32px))',
      }}
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const toastType = t.type || 'success';

          return (
            <motion.div
              key={t.id}
              role={toastType === 'error' ? 'alert' : 'status'}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6, transition: { duration: 0.12 } }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              style={{
                pointerEvents: 'auto',
                background: '#18181b',
                color: '#fafafa',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                borderRadius: '10px',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.18)',
                padding: '9px 12px 9px 14px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                maxWidth: '100%',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  opacity: 0.9,
                }}
              >
                {renderToastIcon(toastType)}
              </span>

              <span
                style={{
                  fontSize: '13px',
                  fontWeight: 500,
                  lineHeight: 1.4,
                  wordBreak: 'break-word',
                }}
              >
                {t.message}
              </span>

              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action?.onClick();
                    removeToast(t.id);
                  }}
                  style={{
                    background: 'rgba(255, 255, 255, 0.14)',
                    color: 'inherit',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    borderRadius: '6px',
                    padding: '3px 9px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {t.action.label}
                </button>
              )}

              {typeof removeToast === 'function' && (
                <button
                  type="button"
                  onClick={() => removeToast(t.id)}
                  aria-label="Dismiss notification"
                  title="Dismiss notification"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'inherit',
                    opacity: 0.68,
                    cursor: 'pointer',
                    padding: '2px',
                    borderRadius: '4px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
