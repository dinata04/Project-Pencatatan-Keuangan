'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CATEGORIES } from '@/data/seed';
import { formatDateID, formatRp, getPaydayCycle, getTodayLocalISO } from '@/lib/format';
import { useApp } from '@/context/AppContext';
import { Icon } from '@/components/ui/Icon';
import { Select } from '@/components/ui/Select';
import { DatePicker } from '@/components/ui/DatePicker';
import { ReceiptModal } from '@/components/modals/ReceiptModal';
import { ConfirmDeleteModal } from '@/components/modals/ConfirmDeleteModal';
import type { Transaction } from '@/types/finance';

interface TxSimpleFilters {
  startDate: string;
  endDate: string;
  category: string;
  search: string;
}

const PAGE_SIZE = 10;

function getInitialFilters(): TxSimpleFilters {
  const cycle = getPaydayCycle();
  return {
    startDate: cycle.startDate,
    endDate: getTodayLocalISO(),
    category: 'all',
    search: '',
  };
}

function getPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('ellipsis');
  for (let i = start; i <= end; i += 1) pages.push(i);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export default function TransactionsPage() {
  const { state, currentUser, isAdmin, openTransactionModal, deleteTransaction } = useApp();

  const [filters, setFilters] = useState<TxSimpleFilters>(getInitialFilters);
  const [currentPage, setCurrentPage] = useState(1);
  const [viewingReceipt, setViewingReceipt] = useState<Transaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  const allCategories = useMemo(
    () => Array.from(new Set([...CATEGORIES.income, ...CATEGORIES.expense])),
    []
  );

  const filtered = useMemo(() => {
    return state.transactions
      .filter((t) => {
        if (filters.startDate && t.date < filters.startDate) return false;
        if (filters.endDate && t.date > filters.endDate) return false;
        if (filters.category !== 'all' && t.category !== filters.category) return false;
        if (filters.search) {
          const q = filters.search.toLowerCase();
          if (
            !(t.note || '').toLowerCase().includes(q) &&
            !(t.category || '').toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.transactions, filters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginated = useMemo(() => {
    const startIdx = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(startIdx, startIdx + PAGE_SIZE);
  }, [filtered, safePage]);

  const rangeStart = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filtered.length);

  const totalIn = filtered
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const totalOut = filtered
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const net = totalIn - totalOut;

  const updateFilter = <K extends keyof TxSimpleFilters>(
    key: K,
    value: TxSimpleFilters[K]
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  };

  return (
    <div className="stack-section">
      <div className="card stack-md">
        <div className="section-head" style={{ marginBottom: 0 }}>
          <div>
            <h3 className="section-title">Filter &amp; Pencatatan Kas</h3>
            <p className="section-sub">
              Setiap transaksi otomatis memperbarui saldo kantong tabungan.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openTransactionModal()}
          >
            <Icon name="plus" className="ico-btn" />
            <span>Catat Transaksi</span>
          </button>
        </div>

        <div className="grid-filters grid-filters-4">
          <div className="input-wrap tx-filter-search">
            <span className="input-left-ico">
              <Icon name="search" className="ico-btn" />
            </span>
            <input
              type="text"
              placeholder="Cari catatan atau kategori..."
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              className="input-field has-left-ico"
            />
          </div>

          <div className="tx-filter-start">
            <DatePicker
              value={filters.startDate}
              onChange={(val) => updateFilter('startDate', val)}
              placeholder="Dari Tanggal"
              title="Dari Tanggal"
              ariaLabel="Dari Tanggal"
              clearable
            />
          </div>

          <div className="tx-filter-end">
            <DatePicker
              value={filters.endDate}
              onChange={(val) => updateFilter('endDate', val)}
              placeholder="Sampai Tanggal"
              title="Sampai Tanggal"
              ariaLabel="Sampai Tanggal"
              clearable
            />
          </div>

          <div className="tx-filter-category">
            <Select
              ariaLabel="Filter Kategori"
              value={filters.category}
              onChange={(val) => updateFilter('category', val)}
              options={[
                { value: 'all', label: 'Semua Kategori' },
                ...allCategories.map((c) => ({ value: c, label: c })),
              ]}
            />
          </div>
        </div>

        <div
          className="grid-3"
          style={{ paddingTop: '14px', borderTop: '1px solid var(--border-soft)' }}
        >
          <div className="mini-stat" style={{ background: 'var(--mint-50)' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-muted)' }}>
              Total Masuk
            </div>
            <div
              className="tabular-nums"
              style={{ fontSize: '19px', fontWeight: 800, color: 'var(--emerald)', marginTop: '3px' }}
            >
              +{formatRp(totalIn)}
            </div>
          </div>

          <div className="mini-stat" style={{ background: 'var(--rose-50)' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-muted)' }}>
              Total Keluar
            </div>
            <div
              className="tabular-nums"
              style={{
                fontSize: '19px',
                fontWeight: 800,
                color: 'var(--rose-600)',
                marginTop: '3px',
              }}
            >
              -{formatRp(totalOut)}
            </div>
          </div>

          <div className="mini-stat" style={{ background: 'var(--lavender-50)' }}>
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-muted)' }}>
              Selisih
            </div>
            <div
              className="tabular-nums"
              style={{
                fontSize: '19px',
                fontWeight: 800,
                color: 'var(--text-jet)',
                marginTop: '3px',
              }}
            >
              {net >= 0 ? '+' : ''}
              {formatRp(net)}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="section-head">
          <h3 className="section-title">Riwayat Transaksi ({filtered.length})</h3>
          <button
            type="button"
            className="btn btn-subtle btn-sm"
            onClick={() => {
              setFilters(getInitialFilters());
              setCurrentPage(1);
            }}
          >
            Reset Filter
          </button>
        </div>

        {/* Mobile Card View (< 640px) */}
        <div className="mobile-only-list">
          {paginated.length === 0 ? (
            <div className="mobile-empty-box">Tidak ada transaksi yang sesuai filter.</div>
          ) : (
            paginated.map((t) => {
              const pocket = state.pockets.find((p) => p.id === t.pocketId);
              const author = state.users.find((u) => u.id === t.userId);
              const isTransfer = t.type === 'transfer_in' || t.type === 'transfer_out';
              const canModify =
                !isTransfer && (isAdmin || (currentUser && t.userId === currentUser.id));
              const isInflow = t.type === 'income' || t.type === 'transfer_in';
              const pillCls = isTransfer
                ? 'pill-lavender'
                : isInflow
                  ? 'pill-mint'
                  : 'pill-rose';

              return (
                <div key={`m-${t.id}`} className="mobile-list-card">
                  <div className="mobile-list-top">
                    <span className={`pill ${pillCls}`}>{t.category}</span>
                    <span
                      className="tabular-nums mobile-list-amount"
                      style={{
                        color: isTransfer
                          ? 'var(--lavender-600)'
                          : isInflow
                            ? 'var(--emerald)'
                            : 'var(--rose-600)',
                      }}
                    >
                      {isInflow ? '+' : '-'}
                      {formatRp(t.amount)}
                    </span>
                  </div>

                  {t.note ? <div className="mobile-list-title">{t.note}</div> : null}

                  <div className="mobile-list-meta">
                    <span>{formatDateID(t.date)}</span>
                    <span>•</span>
                    <span>{pocket?.name || t.pocketName || 'Umum'}</span>
                    <span>•</span>
                    <span>{author?.name || t.userName || 'Anggota'}</span>
                  </div>

                  <div className="mobile-list-foot">
                    <div>
                      {t.receiptName || t.receiptUrl ? (
                        <button
                          type="button"
                          className="pill pill-lavender"
                          onClick={() => setViewingReceipt(t)}
                          title={t.receiptName || 'Lihat Bukti'}
                        >
                          <Icon name="paperclip" className="ico-action" />
                          <span>Lihat Bukti</span>
                        </button>
                      ) : (
                        <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                          Tanpa lampiran
                        </span>
                      )}
                    </div>

                    {canModify ? (
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit"
                          aria-label="Edit transaksi"
                          onClick={() => openTransactionModal(t.id)}
                        >
                          <Icon name="edit" className="ico-action" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="Hapus"
                          aria-label="Hapus transaksi"
                          onClick={() => setDeleteTarget(t)}
                        >
                          <Icon name="trash" className="ico-action" />
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: '12.5px', color: 'var(--text-muted)', fontWeight: 600 }}>
                        {isTransfer ? 'Transfer' : 'Terkunci'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table View (>= 640px) */}
        <div className="table-scroll desktop-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Kategori &amp; Deskripsi</th>
                <th>Kantong</th>
                <th>Penginput</th>
                <th className="text-center">Bukti</th>
                <th className="text-right">Nominal</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="text-center"
                    style={{ padding: '28px', color: 'var(--text-muted)' }}
                  >
                    Tidak ada transaksi yang sesuai filter.
                  </td>
                </tr>
              ) : (
                paginated.map((t) => {
                  const pocket = state.pockets.find((p) => p.id === t.pocketId);
                  const author = state.users.find((u) => u.id === t.userId);
                  const isTransfer = t.type === 'transfer_in' || t.type === 'transfer_out';
                  const canModify =
                    !isTransfer && (isAdmin || (currentUser && t.userId === currentUser.id));
                  const isInflow = t.type === 'income' || t.type === 'transfer_in';
                  const pillCls = isTransfer
                    ? 'pill-lavender'
                    : isInflow
                      ? 'pill-mint'
                      : 'pill-rose';

                  return (
                    <tr key={t.id}>
                      <td
                        style={{
                          fontSize: '14px',
                          fontWeight: 600,
                          color: 'var(--text-body)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {formatDateID(t.date)}
                      </td>
                      <td>
                        <span className={`pill ${pillCls}`} style={{ marginBottom: '5px' }}>
                          {t.category}
                        </span>
                        <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-jet)' }}>
                          {t.note}
                        </div>
                      </td>
                      <td style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-body)' }}>
                        {pocket?.name || t.pocketName || 'Umum'}
                      </td>
                      <td>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          <span
                            className="avatar avatar-sm"
                            style={{
                              background: 'var(--lavender-100)',
                              color: 'var(--lavender-600)',
                            }}
                          >
                            {author?.initials || 'AG'}
                          </span>
                          <span style={{ fontSize: '14px', fontWeight: 600 }}>
                            {author?.name || t.userName || 'Anggota'}
                          </span>
                        </div>
                      </td>
                      <td className="text-center">
                        {t.receiptName || t.receiptUrl ? (
                          <button
                            type="button"
                            className="pill pill-lavender"
                            onClick={() => setViewingReceipt(t)}
                            title={t.receiptName || 'Lihat Bukti'}
                          >
                            <Icon name="paperclip" className="ico-action" />
                            <span>Ada</span>
                          </button>
                        ) : (
                          <span style={{ color: '#CBD5E1' }}>-</span>
                        )}
                      </td>
                      <td
                        className="text-right tabular-nums"
                        style={{
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                          color: isTransfer
                            ? 'var(--lavender-600)'
                            : isInflow
                              ? 'var(--emerald)'
                              : 'var(--rose-600)',
                        }}
                      >
                        {isInflow ? '+' : '-'}
                        {formatRp(t.amount)}
                      </td>
                      <td className="text-right">
                        {canModify ? (
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              type="button"
                              className="icon-btn"
                              title="Edit"
                              onClick={() => openTransactionModal(t.id)}
                            >
                              <Icon name="edit" className="ico-action" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              title="Hapus"
                              onClick={() => setDeleteTarget(t)}
                            >
                              <Icon name="trash" className="ico-action" />
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: '13px', color: '#94A3B8', fontWeight: 600 }}>
                            {isTransfer ? 'Transfer' : 'Terkunci'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > PAGE_SIZE ? (
          <div className="pagination-bar">
            <div className="pagination-info tabular-nums">
              Menampilkan <strong>{rangeStart}–{rangeEnd}</strong> dari{' '}
              <strong>{filtered.length}</strong> transaksi
            </div>

            <div className="pagination-controls" role="navigation" aria-label="Navigasi Halaman">
              <button
                type="button"
                className="page-btn"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
              >
                <Icon name="chevronLeft" className="ico-action" strokeWidth={2.2} />
              </button>

              {getPageNumbers(safePage, totalPages).map((item, idx) =>
                item === 'ellipsis' ? (
                  <span key={`ellipsis-${idx}`} className="page-ellipsis">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={`page-btn tabular-nums ${safePage === item ? 'active' : ''}`}
                    aria-current={safePage === item ? 'page' : undefined}
                    onClick={() => setCurrentPage(item)}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                className="page-btn"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Halaman berikutnya"
              >
                <Icon name="chevronRight" className="ico-action" strokeWidth={2.2} />
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <ReceiptModal
        transaction={viewingReceipt}
        onClose={() => setViewingReceipt(null)}
      />

      <ConfirmDeleteModal
        open={!!deleteTarget}
        title="Hapus Transaksi?"
        description={
          <>
            Apakah Anda yakin ingin menghapus transaksi{' '}
            <strong>{deleteTarget?.category}</strong>? Saldo kantong terkait akan otomatis
            disesuaikan kembali.
          </>
        }
        detail={
          deleteTarget ? (
            <div className="confirm-delete-meta">
              <div>
                <span className="confirm-delete-label">Nominal</span>
                <strong
                  className="tabular-nums"
                  style={{
                    color: deleteTarget.type === 'income' ? 'var(--emerald)' : 'var(--rose-600)',
                  }}
                >
                  {deleteTarget.type === 'income' ? '+' : '-'}
                  {formatRp(deleteTarget.amount)}
                </strong>
              </div>
              <div>
                <span className="confirm-delete-label">Tanggal</span>
                <strong>{formatDateID(deleteTarget.date)}</strong>
              </div>
              {deleteTarget.note ? (
                <div>
                  <span className="confirm-delete-label">Catatan</span>
                  <strong>{deleteTarget.note}</strong>
                </div>
              ) : null}
            </div>
          ) : null
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => (deleteTarget ? deleteTransaction(deleteTarget.id) : false)}
      />
    </div>
  );
}
