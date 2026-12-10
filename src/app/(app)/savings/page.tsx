'use client';

import React, { useState } from 'react';
import { POCKET_THEMES } from '@/data/seed';
import { formatRp, getTotalSavings } from '@/lib/format';
import { useApp } from '@/context/AppContext';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { PocketModal } from '@/components/modals/PocketModal';
import { TransferModal } from '@/components/modals/TransferModal';
import type { Pocket } from '@/types/finance';

export default function SavingsPage() {
  const { state, isAdmin, showToast, deletePocket } = useApp();

  const [pocketModalOpen, setPocketModalOpen] = useState(false);
  const [editingPocket, setEditingPocket] = useState<Pocket | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferFromId, setTransferFromId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Pocket | null>(null);

  const total = getTotalSavings(state.pockets);

  const handleOpenTransfer = (fromId: string | null = null) => {
    if (state.pockets.length < 2) {
      showToast('Minimal butuh 2 kantong untuk memindahkan saldo.', 'info');
      return;
    }
    setTransferFromId(fromId);
    setTransferOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (await deletePocket(deleteTarget.id)) {
      setDeleteTarget(null);
    }
  };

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
          <div className="kpi-label">Total Saldo Seluruh Kantong</div>
          <div
            className="tabular-nums"
            style={{ fontSize: '28px', fontWeight: 800, color: 'var(--text-jet)', marginTop: '2px' }}
          >
            {formatRp(total)}
          </div>
          <div style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {state.pockets.length} kantong tabungan aktif
          </div>
        </div>

        {isAdmin ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <button
              type="button"
              className="btn btn-white btn-sm"
              onClick={() => handleOpenTransfer(null)}
            >
              <Icon name="transactions" className="ico-btn" />
              <span>Pindah Saldo</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingPocket(null);
                setPocketModalOpen(true);
              }}
            >
              <Icon name="plus" className="ico-btn" />
              <span>Buat Tabungan Baru</span>
            </button>
          </div>
        ) : (
          <span className="pill pill-subtle">Mode Lihat (Member)</span>
        )}
      </div>

      <div className="grid-pockets">
        {state.pockets.length === 0 ? (
          <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '32px' }}>
            <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-jet)' }}>
              Belum ada kantong tabungan
            </div>
            <div style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: '4px' }}>
              {isAdmin
                ? 'Klik tombol "Buat Tabungan Baru" di atas untuk mulai mencatat tabungan keluarga.'
                : 'Admin belum membuat kantong tabungan.'}
            </div>
          </div>
        ) : state.pockets.map((p) => {
          const th = POCKET_THEMES[p.theme] || POCKET_THEMES.mint;
          const pct = p.target > 0 ? Math.min(100, Math.round((p.balance / p.target) * 100)) : 0;

          return (
            <div key={p.id} className="pocket-card">
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '10px',
                    marginBottom: '14px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div className={`icon-box ${th.cls}`}>
                      <Icon name={p.icon} className="ico-card" />
                    </div>
                    <div>
                      <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--text-jet)' }}>
                        {p.name}
                      </div>
                      <div style={{ fontSize: '13.5px', color: 'var(--text-muted)' }}>
                        {p.desc || '-'}
                      </div>
                    </div>
                  </div>

                  {isAdmin ? (
                    <div style={{ display: 'inline-flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Edit"
                        onClick={() => {
                          setEditingPocket(p);
                          setPocketModalOpen(true);
                        }}
                      >
                        <Icon name="edit" className="ico-action" />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        title="Hapus"
                        onClick={() => setDeleteTarget(p)}
                      >
                        <Icon name="trash" className="ico-action" />
                      </button>
                    </div>
                  ) : null}
                </div>

                <div
                  className="tabular-nums"
                  style={{ fontSize: '24px', fontWeight: 800, color: 'var(--text-jet)' }}
                >
                  {formatRp(p.balance)}
                </div>
              </div>

              {p.target > 0 ? (
                <div style={{ marginTop: '16px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '13px',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                    }}
                  >
                    <span className="tabular-nums">Target: {formatRp(p.target)}</span>
                    <span className="tabular-nums" style={{ color: 'var(--text-jet)' }}>
                      {pct}%
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className={`progress-fill ${th.bar}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: '16px', fontSize: '13px', color: 'var(--text-muted)' }}>
                  Tanpa target nominal
                </div>
              )}
            </div>
          );
        })}
      </div>

      <PocketModal
        open={pocketModalOpen}
        pocket={editingPocket}
        onClose={() => setPocketModalOpen(false)}
      />

      <TransferModal
        open={transferOpen}
        defaultFromId={transferFromId}
        onClose={() => setTransferOpen(false)}
      />

      {/* Delete Guard / Confirmation Modal */}
      <Modal
        open={!!deleteTarget}
        title={
          deleteTarget && Number(deleteTarget.balance) > 0
            ? 'Tidak Dapat Menghapus Kantong'
            : 'Hapus Kantong Tabungan?'
        }
        subtitle={
          deleteTarget && Number(deleteTarget.balance) > 0
            ? 'Aturan keamanan data keuangan keluarga.'
            : 'Tindakan ini akan menghapus kantong yang bersaldo Rp 0.'
        }
        onClose={() => setDeleteTarget(null)}
      >
        {deleteTarget && Number(deleteTarget.balance) > 0 ? (
          <>
            <div className="alert-error" style={{ marginBottom: '16px' }}>
              <Icon name="alert" className="ico-btn" />
              <span>
                Kantong <strong>{deleteTarget.name}</strong> masih memiliki saldo{' '}
                <strong>{formatRp(deleteTarget.balance)}</strong>.
              </span>
            </div>
            <p style={{ fontSize: '15px', color: 'var(--text-body)', marginBottom: '20px' }}>
              Pindahkan saldo ke kantong lain atau tarik terlebih dahulu sebelum menghapus kantong
              ini agar catatan keuangan tetap akurat.
            </p>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-subtle"
                style={{ flex: 1 }}
                onClick={() => setDeleteTarget(null)}
              >
                Tutup
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={() => {
                  const id = deleteTarget.id;
                  setDeleteTarget(null);
                  handleOpenTransfer(id);
                }}
              >
                Pindah Saldo
              </button>
            </div>
          </>
        ) : deleteTarget ? (
          <>
            <div className="confirm-delete-body">
              <div className="confirm-delete-icon">
                <Icon name="trash" className="ico-card" strokeWidth={2.1} />
              </div>
              <div className="confirm-delete-text">
                Apakah Anda yakin ingin menghapus kantong tabungan{' '}
                <strong>{deleteTarget.name}</strong>?
              </div>
            </div>
            <div className="confirm-delete-actions">
              <button
                type="button"
                className="btn btn-subtle"
                style={{ flex: 1 }}
                onClick={() => setDeleteTarget(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger"
                style={{ flex: 1 }}
                onClick={handleConfirmDelete}
              >
                Hapus
              </button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
