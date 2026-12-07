'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { UserModal } from '@/components/modals/UserModal';
import { ResetPasswordModal } from '@/components/modals/ResetPasswordModal';
import type { User } from '@/types/finance';

export default function UsersPage() {
  const {
    state,
    currentUser,
    isAdmin,
    hydrated,
    showToast,
    toggleUserStatus,
    deleteUser,
    setResetModalOpen,
  } = useApp();
  const router = useRouter();

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [resetPassTarget, setResetPassTarget] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (hydrated && currentUser && !isAdmin) {
      showToast('Hanya Admin yang dapat mengakses Manajemen User.', 'error');
      router.replace('/dashboard');
    }
  }, [hydrated, currentUser, isAdmin, showToast, router]);

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="stack-section">
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
        }}
      >
        <div>
          <h3 className="section-title">Daftar Anggota Keluarga ({state.users.length})</h3>
          <p className="section-sub">
            Menonaktifkan akun (Soft Delete) tetap menjaga seluruh riwayat transaksi anggota.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <button
            type="button"
            className="btn btn-subtle btn-sm"
            onClick={() => setResetModalOpen(true)}
          >
            <Icon name="refresh" className="ico-action" />
            <span>Reset Data Demo</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setEditingUser(null);
              setUserModalOpen(true);
            }}
          >
            <Icon name="plus" className="ico-btn" />
            <span>Tambah Anggota</span>
          </button>
        </div>
      </div>

      <div className="card">
        {/* Mobile Card View (< 640px) */}
        <div className="mobile-only-list">
          {state.users.map((u) => {
            const self = u.id === state.currentUserId;
            return (
              <div
                key={`m-${u.id}`}
                className="mobile-list-card"
                style={!u.active ? { opacity: 0.68 } : undefined}
              >
                <div className="mobile-list-top" style={{ alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <div
                      className="avatar"
                      style={{
                        background:
                          u.role === 'Admin' ? 'var(--lavender-600)' : 'var(--mint-100)',
                        color: u.role === 'Admin' ? '#FFFFFF' : 'var(--emerald)',
                      }}
                    >
                      {u.initials}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '15px',
                          fontWeight: 800,
                          color: 'var(--text-jet)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {u.name}{' '}
                        {self ? (
                          <span style={{ fontSize: '12.5px', color: 'var(--lavender-600)' }}>
                            (Anda)
                          </span>
                        ) : null}
                      </div>
                      <div
                        style={{
                          fontSize: '13px',
                          color: 'var(--text-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {u.email}
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '2px' }}>
                  <span className={`pill ${u.role === 'Admin' ? 'pill-lavender' : 'pill-subtle'}`}>
                    {u.role}
                  </span>
                  <span className={`pill ${u.active ? 'pill-mint' : 'pill-subtle'}`}>
                    <span className="role-dot" />
                    {u.active ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>

                <div className="mobile-list-meta">
                  <span>Login terakhir: {u.lastLogin}</span>
                </div>

                <div className="mobile-list-foot">
                  <div style={{ display: 'inline-flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Edit"
                      aria-label={`Edit ${u.name}`}
                      onClick={() => {
                        setEditingUser(u);
                        setUserModalOpen(true);
                      }}
                    >
                      <Icon name="edit" className="ico-action" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn sky"
                      title="Reset Kata Sandi"
                      aria-label={`Reset sandi ${u.name}`}
                      onClick={() => setResetPassTarget(u)}
                    >
                      <Icon name="key" className="ico-action" />
                    </button>
                    {!self ? (
                      <button
                        type="button"
                        className="icon-btn danger"
                        title="Hapus Anggota"
                        aria-label={`Hapus ${u.name}`}
                        onClick={() => setDeleteTarget(u)}
                      >
                        <Icon name="trash" className="ico-action" />
                      </button>
                    ) : null}
                  </div>

                  {!self ? (
                    <button
                      type="button"
                      className={`btn btn-sm ${u.active ? 'btn-danger-soft' : 'btn-mint-soft'}`}
                      onClick={() => toggleUserStatus(u.id)}
                    >
                      {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table View (>= 640px) */}
        <div className="table-scroll desktop-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Anggota</th>
                <th>Role</th>
                <th>Status</th>
                <th>Terakhir Login</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {state.users.map((u) => {
                const self = u.id === state.currentUserId;
                return (
                  <tr key={u.id} style={!u.active ? { opacity: 0.65 } : undefined}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                        <div
                          className="avatar"
                          style={{
                            background:
                              u.role === 'Admin' ? 'var(--lavender-600)' : 'var(--mint-100)',
                            color: u.role === 'Admin' ? '#FFFFFF' : 'var(--emerald)',
                          }}
                        >
                          {u.initials}
                        </div>
                        <div>
                          <div
                            style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-jet)' }}
                          >
                            {u.name}{' '}
                            {self ? (
                              <span style={{ fontSize: '13px', color: 'var(--lavender-600)' }}>
                                (Anda)
                              </span>
                            ) : null}
                          </div>
                          <div style={{ fontSize: '13.5px', color: 'var(--text-muted)' }}>
                            {u.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className={`pill ${u.role === 'Admin' ? 'pill-lavender' : 'pill-subtle'}`}>
                        {u.role}
                      </span>
                    </td>

                    <td>
                      <span className={`pill ${u.active ? 'pill-mint' : 'pill-subtle'}`}>
                        <span className="role-dot" />
                        {u.active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>

                    <td style={{ fontSize: '14px', color: 'var(--text-muted)' }}>{u.lastLogin}</td>

                    <td className="text-right">
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit"
                          onClick={() => {
                            setEditingUser(u);
                            setUserModalOpen(true);
                          }}
                        >
                          <Icon name="edit" className="ico-action" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn sky"
                          title="Reset Kata Sandi"
                          onClick={() => setResetPassTarget(u)}
                        >
                          <Icon name="key" className="ico-action" />
                        </button>
                        {!self ? (
                          <>
                            <button
                              type="button"
                              className={`btn btn-sm ${u.active ? 'btn-danger-soft' : 'btn-mint-soft'}`}
                              onClick={() => toggleUserStatus(u.id)}
                            >
                              {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              title="Hapus Anggota"
                              aria-label={`Hapus ${u.name}`}
                              onClick={() => setDeleteTarget(u)}
                            >
                              <Icon name="trash" className="ico-action" />
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <UserModal
        open={userModalOpen}
        user={editingUser}
        onClose={() => setUserModalOpen(false)}
      />

      <ResetPasswordModal
        open={!!resetPassTarget}
        user={resetPassTarget}
        onClose={() => setResetPassTarget(null)}
      />

      <Modal
        open={!!deleteTarget}
        title="Hapus Anggota Keluarga?"
        subtitle="Tindakan ini menghapus akun secara permanen jika belum memiliki riwayat transaksi."
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      >
        {deleteTarget ? (
          <>
            <p style={{ fontSize: '15px', color: 'var(--text-body)', marginBottom: '20px' }}>
              Apakah Anda yakin ingin menghapus akun <strong>{deleteTarget.name}</strong> (
              {deleteTarget.email})? Jika anggota ini sudah memiliki riwayat transaksi atau aset
              emas, sistem akan menolak penghapusan dan menyarankan <strong>Nonaktifkan</strong>.
            </p>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-subtle"
                style={{ flex: 1 }}
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger-soft"
                style={{ flex: 1, opacity: deleting ? 0.7 : 1 }}
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  const ok = await deleteUser(deleteTarget.id);
                  setDeleting(false);
                  if (ok) setDeleteTarget(null);
                }}
              >
                {deleting ? 'Menghapus...' : 'Hapus Permanen'}
              </button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
