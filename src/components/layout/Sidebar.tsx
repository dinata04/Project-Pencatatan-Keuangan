'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { Icon, type IconName } from '@/components/ui/Icon';

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  adminOnly?: boolean;
}

export function Sidebar() {
  const pathname = usePathname();
  const { isAdmin, setResetModalOpen } = useApp();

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
          <div className="brand-logo-box">
            <Icon name="savings" className="ico-brand" strokeWidth={2.1} />
          </div>
          <div>
            <div className="sidebar-brand-title">Celengan Kita</div>
            <div className="sidebar-brand-sub">Tabungan Keluarga</div>
          </div>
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
    </aside >
  );
}