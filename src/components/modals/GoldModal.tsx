'use client';

import React, { useEffect, useState } from 'react';
import { formatRp } from '@/lib/format';
import { useApp } from '@/context/AppContext';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { DatePicker } from '@/components/ui/DatePicker';
import type { GoldAsset, GoldBrand } from '@/types/finance';

interface GoldModalProps {
  open: boolean;
  gold: GoldAsset | null;
  onClose: () => void;
}

export function GoldModal({ open, gold, onClose }: GoldModalProps) {
  const { state, saveGold } = useApp();

  const [brand, setBrand] = useState<GoldBrand>('Antam');
  const [buyDate, setBuyDate] = useState('2026-12-04');
  const [grams, setGrams] = useState('1');
  const [pieces, setPieces] = useState('1');
  const [buyPrice, setBuyPrice] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setBrand(gold ? gold.brand : 'Antam');
    setBuyDate(gold ? gold.buyDate : new Date().toISOString().slice(0, 10));
    setGrams(gold ? String(gold.grams) : '1');
    setPieces(gold ? String(gold.pieces) : '1');
    setBuyPrice(gold ? String(gold.buyPrice || '') : '');
    setNote(gold ? gold.note : '');
    setSubmitting(false);
  }, [open, gold]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const ok = await saveGold(
      {
        brand,
        buyDate,
        grams: Number(grams) || 1,
        pieces: Math.max(1, Number(pieces) || 1),
        buyPrice: Number(buyPrice) || 0,
        note,
      },
      gold?.id || null
    );
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      title={gold ? 'Edit Aset Emas' : 'Tambah Aset Emas Batangan'}
      subtitle="Valuasi rupiah dihitung otomatis sesuai merk emas."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <div className="grid-2" style={{ gap: '12px', marginBottom: '16px' }}>
          <div>
            <label htmlFor="gold-brand" className="form-label">
              Merk Emas
            </label>
            <Select
              id="gold-brand"
              value={brand}
              onChange={(val) => setBrand(val as GoldBrand)}
              tone="gold"
              options={(Object.keys(state.goldPrices) as GoldBrand[]).map((b) => ({
                value: b,
                label: b,
                sublabel: `${formatRp(state.goldPrices[b])}/gr`,
              }))}
            />
          </div>
          <div>
            <label htmlFor="gold-buy-date" className="form-label">
              Tanggal Beli
            </label>
            <DatePicker
              id="gold-buy-date"
              value={buyDate}
              onChange={setBuyDate}
              tone="gold"
            />
          </div>
        </div>

        <div className="grid-2" style={{ gap: '12px', marginBottom: '16px' }}>
          <div>
            <label htmlFor="gold-grams" className="form-label">
              Berat (gram)
            </label>
            <input
              id="gold-grams"
              type="number"
              step="0.1"
              min="0.1"
              required
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              className="input-field tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="gold-pieces" className="form-label">
              Jumlah Keping
            </label>
            <input
              id="gold-pieces"
              type="number"
              min={1}
              required
              value={pieces}
              onChange={(e) => setPieces(e.target.value)}
              className="input-field tabular-nums"
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="gold-buy-price" className="form-label">
            Total Harga Beli (Opsional)
          </label>
          <input
            id="gold-buy-price"
            type="number"
            min={0}
            step={1000}
            value={buyPrice}
            onChange={(e) => setBuyPrice(e.target.value)}
            placeholder="Misal: 1550000"
            className="input-field tabular-nums"
          />
        </div>

        <div className="form-group">
          <label htmlFor="gold-note" className="form-label">
            Catatan / Nomor Seri (Opsional)
          </label>
          <input
            id="gold-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Misal: CertiCard Antam"
            className="input-field"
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
            {submitting ? 'Menyimpan...' : 'Simpan Aset'}
          </button>
        </div>
      </form>
    </Modal>
  );
}