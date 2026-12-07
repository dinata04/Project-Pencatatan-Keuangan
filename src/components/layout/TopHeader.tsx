'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { Icon } from '@/components/ui/Icon';

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard Keuangan',
  '/savings': 'Kantong Tabungan',
  '/gold': 'Aset Emas',
  '/transactions': 'Mutasi & Transaksi',
  '/reports': 'Laporan Bulanan',
  '/users': 'Manajemen User',
};

export function TopHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, logout, theme, toggleTheme } = useApp();

  const title = PAGE_TITLES[pathname] || 'Dashboard Keuangan';
  const roleClass = currentUser?.role === 'Admin' ? 'admin' : 'member';
  const isDark = theme === 'dark';

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <header className="top-header no-print">
      <div className="header-left">
        <div className="header-eyebrow">Celengan Kita</div>
        <div className="header-title-row">
          <h2 id="page-title" key={pathname} className="animate-title">
            {title}
          </h2>
          {currentUser ? (
            <span className={`role-pill ${roleClass}`}>
              <span className="role-dot" />
              {currentUser.role} • {currentUser.name}
            </span>
          ) : null}
        </div>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className="theme-toggle-btn"
          onClick={toggleTheme}
          title={isDark ? 'Mode Terang' : 'Mode Gelap'}
          aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
        >
          <Icon name={isDark ? 'sun' : 'moon'} className="ico-btn" strokeWidth={2.1} />
        </button>

        <button
          type="button"
          className="logout-btn"
          onClick={handleLogout}
          title="Keluar"
          aria-label="Keluar"
        >
          <Icon name="logout" className="ico-btn" strokeWidth={2.1} />
          <span className="logout-label">Keluar</span>
        </button>
      </div>
    </header>
  );
}
