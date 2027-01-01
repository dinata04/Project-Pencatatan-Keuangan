'use client';

import React from 'react';
import { formatDateID } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';
import type { Transaction } from '@/types/finance';

interface ReceiptModalProps {
  transaction: Transaction | null;
  onClose: () => void;
}

export function ReceiptModal({ transaction, onClose }: ReceiptModalProps) {
  const isPdf = Boolean(
    transaction?.receiptName?.toLowerCase().endsWith('.pdf') ||
      transaction?.receiptUrl?.toLowerCase().includes('.pdf')
  );

  return (
    <Modal
      open={!!transaction}
      title="Bukti Transaksi"
      subtitle={
        transaction ? `${transaction.category} • ${formatDateID(transaction.date)}` : undefined
      }
      onClose={onClose}
    >
      {transaction?.receiptUrl && !isPdf ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={transaction.receiptUrl}
          alt="Bukti Struk"
          style={{
            width: '100%',
            maxHeight: '55vh',
            objectFit: 'contain',
            borderRadius: '16px',
            background: 'var(--bg-subtle)',
            marginBottom: '18px',
          }}
        />
      ) : (
        <div
          style={{
            padding: '24px',
            borderRadius: '16px',
            background: 'var(--bg-subtle)',
            textAlign: 'center',
            marginBottom: '18px',
          }}
        >
          <div className="icon-box theme-lavender" style={{ margin: '0 auto 12px auto' }}>
            <Icon name="paperclip" className="ico-card" />
          </div>
          <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-jet)' }}>
            {transaction?.receiptName || 'Lampiran Bukti'}
          </div>
          <div style={{ fontSize: '14px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Dokumen bukti tersimpan pada catatan transaksi ini.
          </div>
          {transaction?.receiptUrl ? (
            <a
              href={transaction.receiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-white btn-sm"
              style={{ marginTop: '14px' }}
            >
              Buka Dokumen
            </a>
          ) : null}
        </div>
      )}
      <button type="button" className="btn btn-primary btn-full" onClick={onClose}>
        Tutup
      </button>
    </Modal>
  );
}