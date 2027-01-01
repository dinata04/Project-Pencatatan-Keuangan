'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { formatDateID, formatRp } from '@/lib/format';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard Keuangan',
  '/savings': 'Kantong Tabungan',
  '/gold': 'Aset Emas',
  '/transactions': 'Mutasi & Transaksi',
  '/reports': 'Laporan Bulanan',
  '/users': 'Manajemen User',
};

interface NotifItem {
  id: string;
  title: string;
  desc: string;
  time: string;
  tone: 'mint' | 'rose' | 'gold';
  href: string;
}

export function TopHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { state, currentUser, logout, theme, toggleTheme } = useApp();

  const title = PAGE_TITLES[pathname] || 'Dashboard Keuangan';
  const isDark = theme === 'dark';

  const [notifOpen, setNotifOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const storageKey = currentUser?.id ? `celengan_kita_read_notifs_${currentUser.id}` : null;

  useEffect(() => {
    if (!storageKey) {
      setReadIds([]);
      return;
    }
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) {
        setReadIds([]);
        return;
      }
      const parsed = JSON.parse(raw);
      setReadIds(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
    } catch {
      setReadIds([]);
    }
  }, [storageKey]);

  const persistReadIds = (nextIds: string[]) => {
    const unique = Array.from(new Set(nextIds)).slice(-100);
    setReadIds(unique);
    if (!storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(unique));
    } catch {
      // Ignore storage restrictions
    }
  };

  const notifications = useMemo<NotifItem[]>(() => {
    const list: NotifItem[] = [];

    const recentTx = [...state.transactions]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 3);

    for (const tx of recentTx) {
      const isTransfer = tx.type === 'transfer_in' || tx.type === 'transfer_out';
      const isInflow = tx.type === 'income' || tx.type === 'transfer_in';
      const author = state.users.find((u) => u.id === tx.userId)?.name || tx.userName || 'Anggota';
      list.push({
        id: `tx-${tx.id}`,
        title: `${tx.category} (${isInflow ? '+' : '-'}${formatRp(tx.amount)})`,
        desc: `${author} • ${tx.note || tx.pocketName || 'Mutasi keluarga'}`,
        time: formatDateID(tx.date),
        tone: isInflow ? 'mint' : 'rose',
        href: isTransfer ? '/savings' : '/transactions',
      });
    }

    if (state.goldLastUpdated && state.goldLastUpdated !== 'Belum disinkronkan') {
      list.push({
        id: `gold-${state.goldLastUpdated}`,
        title: 'Harga Emas Live Diperbarui',
        desc: `Antam ${formatRp(state.goldPrices.Antam)}/gr • Galeri24 ${formatRp(state.goldPrices.Galeri24)}/gr`,
        time: state.goldLastUpdated,
        tone: 'gold',
        href: '/gold',
      });
    }

    return list;
  }, [state.transactions, state.users, state.goldLastUpdated, state.goldPrices]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readIds.includes(n.id)).length,
    [notifications, readIds]
  );

  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [notifOpen]);

  const handleMarkAllRead = () => {
    persistReadIds([...readIds, ...notifications.map((n) => n.id)]);
  };

  const handleClickNotification = (item: NotifItem) => {
    if (!readIds.includes(item.id)) {
      persistReadIds([...readIds, item.id]);
    }
    setNotifOpen(false);
    if (pathname !== item.href) {
      router.push(item.href);
    }
  };

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    setLogoutModalOpen(false);
    router.replace('/login');
  };

  const roleSubtitle = currentUser?.familyStatus || 'Kepala Keluarga';

  return (
    <>
      <header className="top-header no-print">
        <div className="header-left">
          <div className="header-eyebrow">Celengan Kita</div>
          <div className="header-title-row">
            <h2 id="page-title" key={pathname} className="animate-title">
              {title}
            </h2>
          </div>
        </div>

        <div className="header-actions">
          {/* Theme Toggle */}
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            title={isDark ? 'Mode Terang' : 'Mode Gelap'}
            aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
          >
            <Icon name={isDark ? 'sun' : 'moon'} className="ico-btn" strokeWidth={2.1} />
          </button>

          {/* Notification Bell + Popover */}
          <div className="notif-wrap" ref={notifRef}>
            <button
              type="button"
              className="notif-btn"
              onClick={() => setNotifOpen((prev) => !prev)}
              title="Notifikasi Keluarga"
              aria-label="Notifikasi Keluarga"
              aria-expanded={notifOpen}
            >
              <Icon name="bell" className="ico-btn" strokeWidth={2.1} />
              {unreadCount > 0 ? (
                <span className="notif-badge tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : null}
            </button>

            {notifOpen ? (
              <div className="notif-popover" role="dialog" aria-label="Notifikasi Keluarga">
                <div className="notif-popover-head">
                  <span className="notif-popover-title">Notifikasi Keluarga</span>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      className="notif-mark-btn"
                      onClick={handleMarkAllRead}
                    >
                      Tandai dibaca
                    </button>
                  ) : null}
                </div>

                <div className="notif-list">
                  {notifications.length === 0 ? (
                    <div className="notif-empty">Belum ada aktivitas terbaru.</div>
                  ) : (
                    notifications.map((item) => {
                      const isUnread = !readIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`notif-item ${isUnread ? 'unread' : ''}`}
                          style={{ width: '100%', textAlign: 'left' }}
                          onClick={() => handleClickNotification(item)}
                        >
                          <span className={`notif-dot tone-${item.tone}`} />
                          <div className="notif-item-body">
                            <div className="notif-item-title">{item.title}</div>
                            <div className="notif-item-desc">{item.desc}</div>
                            <div className="notif-item-time">{item.time}</div>
                          </div>
                          <Icon
                            name="chevronRight"
                            className="ico-action"
                            strokeWidth={2}
                          />
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : null}
          </div>

          {/* User Profile Chip */}
          {currentUser ? (
            <div className="profile-chip" title={`${currentUser.name} — ${roleSubtitle}`}>
              <div className="profile-avatar" aria-hidden="true">
                {roleSubtitle === 'Istri' ? (
                  <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
                    <circle cx="18" cy="18" r="18" fill="#FDECE9" />
                    <path
                      d="M8 34C8 27.8 12 24.4 18 24.4C24 24.4 28 27.8 28 34"
                      fill="#E07A5F"
                    />
                    <path
                      d="M11 16C11 10.6 14 8 18 8C22 8 25 10.6 25 16V23.5C23.4 24.6 20.8 25.2 18 25.2C15.2 25.2 12.6 24.6 11 23.5V16Z"
                      fill="#3B2B23"
                    />
                    <circle cx="18" cy="16" r="5.6" fill="#F6CCA9" />
                    <path
                      d="M12.6 15C14.2 12 17.5 11.2 21.8 12.4C22.9 12.7 23.4 13.8 23.6 15C21.6 13.2 17.4 12.5 12.6 15Z"
                      fill="#3B2B23"
                    />
                    <circle cx="16.1" cy="16.2" r="0.85" fill="#2A2623" />
                    <circle cx="19.9" cy="16.2" r="0.85" fill="#2A2623" />
                    <path
                      d="M16.4 18.6C17.3 19.6 18.7 19.6 19.6 18.6"
                      stroke="#2A2623"
                      strokeWidth="1.05"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : roleSubtitle === 'Anak' ? (
                  <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
                    <circle cx="18" cy="18" r="18" fill="#FEF3C7" />
                    <path
                      d="M9.5 34C9.5 28.4 13 25.4 18 25.4C23 25.4 26.5 28.4 26.5 34"
                      fill="#F2994A"
                    />
                    <circle cx="18" cy="17.5" r="5.8" fill="#F6CCA9" />
                    <path
                      d="M12.2 16.5C12.2 12.6 14.8 10.6 18.2 10.6C21.5 10.6 23.8 12.8 23.7 16.5C22 14.5 20.1 13.8 18 13.8C15.8 13.8 13.9 14.7 12.2 16.5Z"
                      fill="#2A2623"
                    />
                    <circle cx="16.1" cy="17.7" r="0.85" fill="#2A2623" />
                    <circle cx="19.9" cy="17.7" r="0.85" fill="#2A2623" />
                    <path
                      d="M16.4 20C17.3 21 18.7 21 19.6 20"
                      stroke="#2A2623"
                      strokeWidth="1.05"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
                    <circle cx="18" cy="18" r="18" fill="#DFF2E6" />
                    <path
                      d="M8 34C8 27.5 12 24 18 24C24 24 28 27.5 28 34"
                      fill="#1F7347"
                    />
                    <circle cx="18" cy="15.5" r="6.2" fill="#F4C7A6" />
                    <path
                      d="M11.8 14.5C11.8 10.6 14.5 8.5 18.2 8.5C21.8 8.5 24.3 10.7 24.1 14.3C22.6 12.4 20.4 11.7 18 11.7C15.5 11.7 13.4 12.6 11.8 14.5Z"
                      fill="#2A2623"
                    />
                    <circle cx="16" cy="15.5" r="0.9" fill="#2A2623" />
                    <circle cx="20" cy="15.5" r="0.9" fill="#2A2623" />
                    <path
                      d="M16.3 18.1C17.2 19.2 18.8 19.2 19.7 18.1"
                      stroke="#2A2623"
                      strokeWidth="1.1"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </div>
              <div className="profile-meta">
                <div className="profile-name">{currentUser.name}</div>
                <div className="profile-role">{roleSubtitle}</div>
              </div>
            </div>
          ) : null}

          {/* Logout Button -> Opens Confirmation Modal */}
          <button
            type="button"
            className="logout-btn"
            onClick={() => setLogoutModalOpen(true)}
            title="Keluar"
            aria-label="Keluar"
          >
            <Icon name="logout" className="ico-btn" strokeWidth={2.1} />
            <span className="logout-label">Keluar</span>
          </button>
        </div>
      </header>

      {/* Logout Confirmation Modal */}
      <Modal
        open={logoutModalOpen}
        onClose={() => {
          if (!loggingOut) setLogoutModalOpen(false);
        }}
        title="Konfirmasi Keluar"
      >
        <div className="confirm-delete-body">
          <div className="confirm-delete-icon">
            <Icon name="logout" className="ico-card" strokeWidth={2.2} />
          </div>
          <div className="confirm-delete-text">
            Apakah kamu yakin ingin keluar ?
          </div>
        </div>

        <div className="confirm-delete-actions">
          <button
            type="button"
            className="btn btn-subtle btn-full"
            disabled={loggingOut}
            onClick={() => setLogoutModalOpen(false)}
          >
            Batal
          </button>
          <button
            type="button"
            className="btn btn-danger btn-full"
            disabled={loggingOut}
            style={{ opacity: loggingOut ? 0.7 : 1 }}
            onClick={handleConfirmLogout}
          >
            <Icon name="logout" className="ico-action" strokeWidth={2.2} />
            <span>{loggingOut ? 'Keluar...' : 'Keluar'}</span>
          </button>
        </div>
      </Modal>
    </>
  );
}
