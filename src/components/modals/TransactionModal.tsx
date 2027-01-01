'use client';

import React, { useEffect, useState } from 'react';
import { CATEGORIES } from '@/data/seed';
import { formatRp, formatThousandInput, parseDigits } from '@/lib/format';
import { useApp } from '@/context/AppContext';
import { ApiClientError, uploadReceiptFile } from '@/services/apiClient';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';
import { Select } from '@/components/ui/Select';
import { DatePicker } from '@/components/ui/DatePicker';
import type { TransactionType } from '@/types/finance';

export function TransactionModal() {
  const { state, txModal, closeTransactionModal, saveTransaction, showToast } = useApp();

  const existing = txModal.editId
    ? state.transactions.find((t) => t.id === txModal.editId) || null
    : null;

  const [type, setType] = useState<TransactionType>('expense');
  const [amountDisplay, setAmountDisplay] = useState('');
  const [pocketId, setPocketId] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState('2026-12-06');
  const [note, setNote] = useState('');
  const [receiptName, setReceiptName] = useState<string | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!txModal.open) return;

    const nextType: TransactionType =
      existing && (existing.type === 'income' || existing.type === 'expense')
        ? existing.type
        : 'expense';
    setType(nextType);
    setAmountDisplay(
      existing ? Math.round(Number(existing.amount) || 0).toLocaleString('id-ID') : ''
    );
    setPocketId(
      existing
        ? existing.pocketId
        : txModal.defaultPocketId || state.pockets[0]?.id || ''
    );
    setCategory(existing ? existing.category : CATEGORIES[nextType][0]);
    setDate(existing ? existing.date : new Date().toISOString().slice(0, 10));
    setNote(existing ? existing.note : '');
    setReceiptName(existing ? existing.receiptName : null);
    setReceiptUrl(existing ? existing.receiptUrl : null);
  }, [txModal.open, txModal.editId, txModal.defaultPocketId, existing, state.pockets]);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    if (!CATEGORIES[nextType].includes(category)) {
      setCategory(CATEGORIES[nextType][0]);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      showToast('Format file hanya boleh JPG, PNG, atau PDF.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Ukuran file bukti maksimal 2MB.', 'error');
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadReceiptFile(file);
      setReceiptName(uploaded.receipt_name);
      setReceiptUrl(uploaded.receipt_url);
      showToast('Bukti transaksi berhasil diunggah.');
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Gagal mengunggah bukti transaksi.',
        'error'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || uploading) return;
    setSubmitting(true);
    const ok = await saveTransaction(
      {
        type,
        amount: parseDigits(amountDisplay),
        pocketId,
        category,
        date,
        note,
        receiptName,
        receiptUrl,
      },
      existing?.id || null
    );
    setSubmitting(false);
    if (ok) closeTransactionModal();
  };

  return (
    <Modal
      open={txModal.open}
      title={existing ? 'Edit Mutasi' : 'Tambah Mutasi'}
      subtitle="Saldo kantong tabungan akan dihitung ulang secara otomatis."
      onClose={closeTransactionModal}
    >
      <form onSubmit={handleSubmit}>
        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${type === 'income' ? 'active' : ''}`}
            onClick={() => handleTypeChange('income')}
          >
            Pemasukan
          </button>
          <button
            type="button"
            className={`seg-btn ${type === 'expense' ? 'active' : ''}`}
            onClick={() => handleTypeChange('expense')}
          >
            Pengeluaran
          </button>
        </div>

        <div className="form-group">
          <label htmlFor="tx-amount-input" className="form-label">
            Nominal (Rp)
          </label>
          <input
            id="tx-amount-input"
            type="text"
            inputMode="numeric"
            required
            value={amountDisplay}
            onChange={(e) => setAmountDisplay(formatThousandInput(e.target.value))}
            placeholder="Contoh: 250.000"
            className="input-field tabular-nums"
            style={{ fontSize: '19px', fontWeight: 800, height: '52px' }}
          />
        </div>

        <div className="grid-2" style={{ gap: '12px', marginBottom: '16px' }}>
          <div>
            <label htmlFor="tx-pocket-select" className="form-label">
              Kantong Tabungan
            </label>
            <Select
              id="tx-pocket-select"
              value={pocketId}
              onChange={setPocketId}
              tone={type === 'income' ? 'mint' : 'rose'}
              options={state.pockets.map((p) => ({
                value: p.id,
                label: p.name,
                sublabel: formatRp(p.balance),
              }))}
            />
          </div>
          <div>
            <label htmlFor="tx-cat-select" className="form-label">
              Kategori
            </label>
            <Select
              id="tx-cat-select"
              value={category}
              onChange={setCategory}
              tone={type === 'income' ? 'mint' : 'rose'}
              options={CATEGORIES[type].map((cat) => ({
                value: cat,
                label: cat,
              }))}
            />
          </div>
        </div>

        <div className="grid-2" style={{ gap: '12px', marginBottom: '16px' }}>
          <div>
            <label htmlFor="tx-date-input" className="form-label">
              Tanggal
            </label>
            <DatePicker
              id="tx-date-input"
              value={date}
              onChange={setDate}
              tone={type === 'income' ? 'mint' : 'rose'}
            />
          </div>
          <div>
            <label htmlFor="tx-note-input" className="form-label">
              Catatan / Deskripsi
            </label>
            <input
              id="tx-note-input"
              type="text"
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Misal: Belanja dapur"
              className="input-field"
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Bukti Transaksi / Struk (Opsional, maks. 2MB)</label>
          <label className="upload-box">
            <Icon name="paperclip" className="ico-btn" />
            <span>
              {uploading
                ? 'Mengunggah bukti...'
                : receiptName || 'Pilih file struk (JPG/PNG/PDF)'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              disabled={uploading}
              className="hidden"
              onChange={handleFileChange}
            />
          </label>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '18px' }}>
          <button
            type="button"
            className="btn btn-subtle"
            style={{ flex: 1 }}
            onClick={closeTransactionModal}
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting || uploading}
            className="btn btn-primary"
            style={{ flex: 1, opacity: submitting || uploading ? 0.7 : 1 }}
          >
            {submitting ? 'Menyimpan...' : 'Simpan Mutasi'}
          </button>
        </div>
      </form>
    </Modal>
  );
}