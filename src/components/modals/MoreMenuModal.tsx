'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { Modal } from '@/components/ui/Modal';
import { Icon, type IconName } from '@/components/ui/Icon';

interface MenuItem {
  href: string;
  label: string;
  desc: string;
  icon: IconName;
  theme: string;
}

export function MoreMenuModal() {
  const { isAdmin, moreModalOpen, setMoreModalOpen } = useApp();
  const pathname = usePathname();
  const router = useRouter();

  const items: MenuItem[] = [
    {
      href: '/gold',
      label: 'Aset Emas',
      desc: 'Portofolio emas & harga buyback real-time',
      icon: 'gold',
      theme: 'theme-gold',
    },
    {
      href: '/reports',
      label: 'Laporan Bulanan',
      desc: 'Pratinjau & export laporan bulanan PDF A4',
      icon: 'reports',
      theme: 'theme-lavender',
    },
    ...(isAdmin
      ? [
          {
            href: '/users',
            label: 'Manajemen User',
            desc: 'Kelola anggota keluarga & peran (Admin)',
            icon: 'users' as IconName,
            theme: 'theme-mint',
          },
        ]
      : []),
  ];

  const handleNavigate = (href: string) => {
    setMoreModalOpen(false);
    router.push(href);
  };

  return (
    <Modal
      open={moreModalOpen}
      title="Menu Lainnya"
      subtitle="Akses cepat fitur Celengan Kita lainnya."
      onClose={() => setMoreModalOpen(false)}
    >
      <div className="more-menu-list">
        {items.map((item) => (
          <button
            key={item.href}
            type="button"
            className={`more-menu-item ${pathname === item.href ? 'active' : ''}`}
            onClick={() => handleNavigate(item.href)}
          >
            <div className="more-menu-left">
              <div className={`icon-box ${item.theme}`}>
                <Icon name={item.icon} className="ico-card" />
              </div>
              <div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-jet)' }}>
                  {item.label}
                </div>
                <div style={{ fontSize: '13.5px', color: 'var(--text-muted)', marginTop: '1px' }}>
                  {item.desc}
                </div>
              </div>
            </div>
            <span style={{ color: 'var(--text-muted)' }}>
              <Icon name="chevronRight" className="ico-btn" />
            </span>
          </button>
        ))}
      </div>
    </Modal>
  );
}