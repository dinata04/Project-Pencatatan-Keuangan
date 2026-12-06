'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { Icon } from '@/components/ui/Icon';

export function MobileNav() {
  const pathname = usePathname();
  const { openTransactionModal, setMoreModalOpen } = useApp();

  const isMoreActive = ['/gold', '/reports', '/users'].includes(pathname);

  return (
    <nav className="mobile-nav no-print" aria-label="Navigasi Mobile">
      <Link
        href="/dashboard"
        className={`mobile-nav-btn ${pathname === '/dashboard' ? 'active' : ''}`}
      >
        <Icon name="dashboard" className="ico-nav" />
        <span>Dashboard</span>
      </Link>

      <Link
        href="/transactions"
        className={`mobile-nav-btn ${pathname === '/transactions' ? 'active' : ''}`}
      >
        <Icon name="transactions" className="ico-nav" />
        <span>Mutasi</span>
      </Link>

      <div className="mobile-fab-slot">
        <button
          type="button"
          className="mobile-fab-btn"
          onClick={() => openTransactionModal()}
          aria-label="Tambah Mutasi"
          title="Tambah Mutasi"
        >
          <Icon name="plus" className="ico-brand" />
        </button>
      </div>

      <Link
        href="/savings"
        className={`mobile-nav-btn ${pathname === '/savings' ? 'active' : ''}`}
      >
        <Icon name="savings" className="ico-nav" />
        <span>Tabungan</span>
      </Link>

      <button
        type="button"
        className={`mobile-nav-btn ${isMoreActive ? 'active' : ''}`}
        onClick={() => setMoreModalOpen(true)}
      >
        <Icon name="more" className="ico-nav" />
        <span>Lainnya</span>
      </button>
    </nav>
  );
}