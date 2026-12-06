'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { Icon } from '@/components/ui/Icon';

export function DesktopFab() {
  const { openTransactionModal } = useApp();

  return (
    <div className="desktop-fab-wrap no-print">
      <button
        type="button"
        className="desktop-fab"
        onClick={() => openTransactionModal()}
        aria-label="Tambah Mutasi"
      >
        <Icon name="plus" className="ico-brand" strokeWidth={2.5} />
        <span className="desktop-fab-tooltip">Tambah Mutasi</span>
      </button>
    </div>
  );
}