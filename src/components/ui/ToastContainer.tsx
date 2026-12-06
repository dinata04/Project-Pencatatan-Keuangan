'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { Icon } from './Icon';

export function ToastContainer() {
  const { toasts } = useApp();

  return (
    <div id="toast-container" className="no-print" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast-item ${toast.type} animate-view`}>
          <Icon name={toast.type === 'error' ? 'alert' : 'check'} className="ico-btn" />
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}
