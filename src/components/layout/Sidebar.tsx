'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { Icon, type IconName } from '@/components/ui/Icon';
import { BrandLogo } from '@/components/ui/BrandLogo';

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  adminOnly?: boolean;
}

export function Sidebar() {
  const pathname = usePathname();
  const { isAdmin, openTransactionModal } = useApp();

  const items = useMemo<NavItem[]>(
    () => [
      { href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
      { href: '/savings', label: 'Kantong Tabungan', icon: 'savings' },
      { href: '/gold', label: 'Aset Emas', icon: 'gold' },
      { href: '/transactions', label: 'Mutasi', icon: 'transactions' },
      { href: '/reports', label: 'Laporan Bulanan', icon: 'reports' },
      ...(isAdmin
        ? [{ href: '/users', label: 'Manajemen User', icon: 'users' as IconName, adminOnly: true }]
        : []),
    ],
    [isAdmin]
  );

  const [optimisticHref, setOptimisticHref] = useState<string | null>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [indicator, setIndicator] = useState<{ top: number; height: number; ready: boolean }>({
    top: 0,
    height: 44,
    ready: false,
  });
  const hasMountedRef = useRef(false);

  useEffect(() => {
    setOptimisticHref(null);
  }, [pathname]);

  const activeHref = optimisticHref || pathname;

  useLayoutEffect(() => {
    const activeEl = itemRefs.current[activeHref];
    if (!activeEl) return;

    setIndicator({
      top: activeEl.offsetTop,
      height: activeEl.offsetHeight,
      ready: true,
    });

    if (!hasMountedRef.current) {
      const id = window.requestAnimationFrame(() => {
        hasMountedRef.current = true;
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [activeHref, items]);

  return (
    <aside className="sidebar no-print">
      <div>
        <div className="sidebar-brand">
          <BrandLogo size={54} className="sidebar-brand-svg" />
          <div className="sidebar-brand-title">CELENGAN KITA</div>
          <div className="sidebar-brand-sub">Bersama Mengelola Masa Depan</div>
        </div>

        <nav className="nav-list" aria-label="Navigasi Utama">
          {indicator.ready ? (
            <span
              aria-hidden="true"
              className={`nav-active-indicator ${hasMountedRef.current ? 'animated' : ''}`}
              style={{
                transform: `translate3d(0, ${indicator.top}px, 0)`,
                height: `${indicator.height}px`,
              }}
            />
          ) : null}

          {items.map((item) => {
            const active = activeHref === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                ref={(el) => {
                  itemRefs.current[item.href] = el;
                }}
                onClick={() => {
                  if (item.href !== pathname) setOptimisticHref(item.href);
                }}
                className={`nav-btn ${active ? 'active' : ''}`}
              >
                <span className="nav-btn-left">
                  <Icon name={item.icon} className="ico-nav" />
                  <span>{item.label}</span>
                </span>
                {item.adminOnly ? <span className="nav-admin-tag">Admin</span> : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-promo">
        <svg width="46" height="42" viewBox="0 0 46 42" fill="none" aria-hidden="true">
          <ellipse cx="23" cy="36" rx="14" ry="4" fill="#D97706" />
          <rect x="9" y="30" width="28" height="6" fill="#F59E0B" />
          <ellipse cx="23" cy="30" rx="14" ry="4" fill="#FBBF24" />
          <rect x="9" y="24" width="28" height="6" fill="#F59E0B" />
          <ellipse cx="23" cy="24" rx="14" ry="4" fill="#FDE68A" />
          <path d="M23 23V11" stroke="#6EE7B7" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M23 15C17 15 13 11 14 6C19 6 23 10 23 15Z" fill="#6EE7B7" />
          <path d="M23 13C29 13 33 9 32 4C27 4 23 8 23 13Z" fill="#34D399" />
        </svg>
        <p className="sidebar-promo-text">
          Kelola keuangan keluarga lebih mudah, bersama Celengan Kita.
        </p>
        <button
          type="button"
          className="sidebar-promo-btn"
          onClick={() => openTransactionModal()}
        >
          <span>Catat Mutasi</span>
          <Icon name="arrowRight" className="ico-action" strokeWidth={2.3} />
        </button>
      </div>
    </aside>
  );
}
