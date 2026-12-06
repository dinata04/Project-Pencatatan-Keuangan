'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { Modal } from '@/components/ui/Modal';

export function ResetDemoModal() {
  const { resetModalOpen, setResetModalOpen, confirmResetDemo } = useApp();

  return (
    <Modal
      open={resetModalOpen}
      title="Reset Data Demo?"
      subtitle="Kembalikan semua tabungan, emas, transaksi, dan user ke kondisi awal."
      onClose={() => setResetModalOpen(false)}
    >
      <p style={{ fontSize: '15px', color: 'var(--text-body)', marginBottom: '20px' }}>
        Semua perubahan di sesi ini akan dikembalikan ke data awal Celengan Kita (Desember 2026).
      </p>
      <div style={{ display: 'flex', gap: '10px' }}>
        <button
          type="button"
          className="btn btn-subtle"
          style={{ flex: 1 }}
          onClick={() => setResetModalOpen(false)}
        >
          Batal
        </button>
        <button
          type="button"
          className="btn btn-primary"
          style={{ flex: 1 }}
          onClick={confirmResetDemo}
        >
          Reset Sekarang
        </button>
      </div>
    </Modal>
  );
}