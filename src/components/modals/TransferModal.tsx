'use client';

import React, { useEffect, useState } from 'react';
import { formatRp } from '@/lib/format';
import { useApp } from '@/context/AppContext';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';

interface TransferModalProps {
  open: boolean;
  defaultFromId: string | null;
  onClose: () => void;
}

export function TransferModal({ open, defaultFromId, onClose }: TransferModalProps) {
  const { state, transferPocketBalance } = useApp();

  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || state.pockets.length < 2) return;
    const src =
      (defaultFromId ? state.pockets.find((p) => p.id === defaultFromId) : null) ||
      state.pockets[0];
    const dest = state.pockets.find((p) => p.id !== src.id) || state.pockets[0];
    setFromId(src.id);
    setToId(dest.id);
    setAmount(src.balance > 0 ? String(src.balance) : '');
    setSubmitting(false);
  }, [open, defaultFromId, state.pockets]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const ok = await transferPocketBalance(fromId, toId, Number(amount) || 0);
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      title="Pindah Saldo Antar Kantong"
      subtitle="Pindahkan saldo tanpa mengubah Total Aset Kita."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="transfer-from" className="form-label">
            Dari Kantong
          </label>
          <Select
            id="transfer-from"
            value={fromId}
            onChange={setFromId}
            tone="mint"
            options={state.pockets.map((p) => ({
              value: p.id,
              label: p.name,
              sublabel: formatRp(p.balance),
            }))}
          />
        </div>

        <div className="form-group">
          <label htmlFor="transfer-to" className="form-label">
            Ke Kantong Tujuan
          </label>
          <Select
            id="transfer-to"
            value={toId}
            onChange={setToId}
            tone="mint"
            options={state.pockets.map((p) => ({
              value: p.id,
              label: p.name,
              sublabel: formatRp(p.balance),
            }))}
          />
        </div>

        <div className="form-group">
          <label htmlFor="transfer-amount" className="form-label">
            Nominal Pindah (Rp)
          </label>
          <input
            id="transfer-amount"
            type="number"
            min={1000}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Masukkan nominal"
            className="input-field tabular-nums"
          />
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '18px' }}>
          <button type="button" className="btn btn-subtle" style={{ flex: 1 }} onClick={onClose}>
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary"
            style={{ flex: 1, opacity: submitting ? 0.7 : 1 }}
          >
            {submitting ? 'Memindahkan...' : 'Pindahkan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}