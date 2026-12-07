'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  formatDateID,
  formatMonthYearID,
  formatRp,
  getTotalGoldGrams,
  getTotalGoldValue,
  getTotalSavings,
} from '@/lib/format';
import { useApp } from '@/context/AppContext';
import { ApiClientError, downloadMonthlyReportPdf } from '@/services/apiClient';
import { Icon } from '@/components/ui/Icon';
import { Select } from '@/components/ui/Select';
import { MonthPicker } from '@/components/ui/MonthPicker';
import type { ReportFilters } from '@/types/finance';

export default function ReportsPage() {
  const { state, showToast } = useApp();

  const [filter, setFilter] = useState<ReportFilters>({
    month: '2026-12',
    pocketId: 'all',
    userId: 'all',
  });
  const [generatedAt, setGeneratedAt] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setGeneratedAt(
      new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
    );
  }, [filter]);

  const monthTx = useMemo(() => {
    return state.transactions
      .filter((t) => t.date && t.date.startsWith(filter.month))
      .filter((t) => filter.pocketId === 'all' || t.pocketId === filter.pocketId)
      .filter((t) => filter.userId === 'all' || t.userId === filter.userId)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [state.transactions, filter]);

  const totalIn = monthTx
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const totalOut = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const net = totalIn - totalOut;
  const savingsRate = totalIn > 0 ? ((net / totalIn) * 100).toFixed(1) : '0.0';

  const catRows = useMemo(() => {
    const map: Record<string, number> = {};
    monthTx
      .filter((t) => t.type === 'income' || t.type === 'expense')
      .forEach((t) => {
        const key = `${t.type}|${t.category}`;
        map[key] = (map[key] || 0) + Number(t.amount);
      });
    return Object.entries(map)
      .map(([key, val]) => {
        const [type, cat] = key.split('|');
        const base = type === 'income' ? totalIn : totalOut;
        return {
          key,
          type,
          cat,
          val,
          pct: base > 0 ? ((val / base) * 100).toFixed(1) : '0.0',
        };
      })
      .sort((a, b) => b.val - a.val);
  }, [monthTx, totalIn, totalOut]);

  const totalSavings = getTotalSavings(state.pockets);
  const totalGold = getTotalGoldValue(state.golds, state.goldPrices);
  const totalGrams = getTotalGoldGrams(state.golds);

  const exportReportPDF = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const [yearStr, monthStr] = filter.month.split('-');
      await downloadMonthlyReportPdf({
        year: Number(yearStr) || 2026,
        month: Number(monthStr) || 12,
        pocketId: filter.pocketId,
        userId: filter.userId,
      });
      showToast(`Laporan_Celengan_Kita_${filter.month}.pdf berhasil diunduh!`);
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Gagal mengekspor PDF laporan.',
        'error'
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="stack-section">
      <div className="card no-print report-filter-card">
        <div className="report-filter-grid">
          <div className="report-filter-item">
            <label htmlFor="report-month" className="form-label">
              Bulan &amp; Tahun
            </label>
            <MonthPicker
              id="report-month"
              value={filter.month}
              onChange={(val) => setFilter((prev) => ({ ...prev, month: val }))}
            />
          </div>

          <div className="report-filter-item">
            <label htmlFor="report-pocket" className="form-label">
              Kantong Tabungan
            </label>
            <Select
              id="report-pocket"
              value={filter.pocketId}
              onChange={(val) => setFilter((prev) => ({ ...prev, pocketId: val }))}
              options={[
                { value: 'all', label: 'Semua Kantong' },
                ...state.pockets.map((p) => ({ value: p.id, label: p.name })),
              ]}
            />
          </div>

          <div className="report-filter-item">
            <label htmlFor="report-user" className="form-label">
              Anggota Keluarga
            </label>
            <Select
              id="report-user"
              value={filter.userId}
              onChange={(val) => setFilter((prev) => ({ ...prev, userId: val }))}
              options={[
                { value: 'all', label: 'Semua Anggota' },
                ...state.users.map((u) => ({ value: u.id, label: u.name })),
              ]}
            />
          </div>

          <button
            type="button"
            className="btn btn-primary report-export-btn"
            disabled={exporting}
            style={{ opacity: exporting ? 0.7 : 1 }}
            onClick={exportReportPDF}
          >
            <Icon name="printer" className="ico-btn" />
            <span>{exporting ? 'Membuat PDF...' : 'Export PDF'}</span>
          </button>
        </div>
      </div>

      <div id="a4-report-sheet">
        <div className="a4-header">
          <div className="a4-header-brand">
            <div className="a4-brand-row">
              <div className="brand-logo-box a4-brand-logo">
                <Icon name="brand" className="ico-brand" strokeWidth={2.1} />
              </div>
              <div>
                <div className="sidebar-brand-title">Celengan Kita</div>
                <div className="sidebar-brand-sub">Tabungan Keluarga</div>
              </div>
            </div>
            <div className="a4-eyebrow">LAPORAN KEUANGAN BULANAN</div>
            <p className="a4-period">
              Periode:{' '}
              <strong style={{ color: 'var(--text-jet)' }}>
                {formatMonthYearID(filter.month)}
              </strong>
            </p>
          </div>

          <div className="a4-header-meta tabular-nums">
            <div className="a4-meta-title">Arsip Laporan Keluarga</div>
            <div>Dicetak: {generatedAt || '-'} WIB</div>
            <div className="a4-meta-file">Laporan_Celengan_Kita_{filter.month}.pdf</div>
          </div>
        </div>

        <h4 className="a4-sec-title">1. Ringkasan Arus Kas</h4>
        <div className="a4-kpi-grid">
          <div className="mini-stat a4-kpi-card" style={{ background: 'var(--mint-50)' }}>
            <div className="a4-kpi-label">Pemasukan</div>
            <div className="tabular-nums a4-kpi-val" style={{ color: 'var(--emerald)' }}>
              {formatRp(totalIn)}
            </div>
          </div>

          <div className="mini-stat a4-kpi-card" style={{ background: 'var(--rose-50)' }}>
            <div className="a4-kpi-label">Pengeluaran</div>
            <div className="tabular-nums a4-kpi-val" style={{ color: 'var(--rose-600)' }}>
              {formatRp(totalOut)}
            </div>
          </div>

          <div className="mini-stat a4-kpi-card" style={{ background: 'var(--bg-subtle)' }}>
            <div className="a4-kpi-label">Net Cashflow</div>
            <div className="tabular-nums a4-kpi-val" style={{ color: 'var(--text-jet)' }}>
              {net >= 0 ? '+' : ''}
              {formatRp(net)}
            </div>
          </div>

          <div className="mini-stat a4-kpi-card" style={{ background: 'var(--lavender-50)' }}>
            <div className="a4-kpi-label">Savings Rate</div>
            <div className="tabular-nums a4-kpi-val" style={{ color: 'var(--lavender-600)' }}>
              {savingsRate}%
            </div>
          </div>
        </div>

        <div className="grid-2 a4-two-col">
          <div style={{ minWidth: 0 }}>
            <h4 className="a4-sec-title">2. Rekapitulasi per Kategori</h4>
            <div className="table-scroll">
              <table className="a4-table">
                <thead>
                  <tr>
                    <th>Kategori</th>
                    <th className="text-right">Nominal</th>
                    <th className="text-right">%</th>
                  </tr>
                </thead>
                <tbody>
                  {catRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="text-center"
                        style={{ color: 'var(--text-muted)', padding: '16px' }}
                      >
                        Belum ada mutasi bulan ini.
                      </td>
                    </tr>
                  ) : (
                    catRows.map((r) => (
                      <tr key={r.key}>
                        <td style={{ fontWeight: 700 }}>
                          <span
                            style={{
                              display: 'inline-block',
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              marginRight: '7px',
                              background: r.type === 'income' ? 'var(--emerald)' : 'var(--rose-600)',
                            }}
                          />
                          {r.cat}
                        </td>
                        <td
                          className="text-right tabular-nums"
                          style={{ fontWeight: 700, whiteSpace: 'nowrap' }}
                        >
                          {formatRp(r.val)}
                        </td>
                        <td
                          className="text-right tabular-nums"
                          style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}
                        >
                          {r.pct}%
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ minWidth: 0 }}>
            <h4 className="a4-sec-title">3. Posisi Aset (Snapshot)</h4>
            <div className="table-scroll">
              <table className="a4-table">
                <thead>
                  <tr>
                    <th>Aset / Kantong</th>
                    <th className="text-right">Saldo / Valuasi</th>
                  </tr>
                </thead>
                <tbody>
                  {state.pockets.map((p) => (
                    <tr key={p.id}>
                      <td style={{ fontWeight: 700 }}>{p.name}</td>
                      <td
                        className="text-right tabular-nums"
                        style={{ fontWeight: 700, whiteSpace: 'nowrap' }}
                      >
                        {formatRp(p.balance)}
                      </td>
                    </tr>
                  ))}
                  <tr style={{ background: 'var(--gold-50)' }}>
                    <td style={{ fontWeight: 800, color: 'var(--gold-900)' }}>
                      Aset Emas ({totalGrams.toFixed(2)} gr)
                    </td>
                    <td
                      className="text-right tabular-nums"
                      style={{ fontWeight: 800, color: 'var(--gold-900)', whiteSpace: 'nowrap' }}
                    >
                      {formatRp(totalGold)}
                    </td>
                  </tr>
                  <tr style={{ borderTop: '2px solid var(--text-jet)' }}>
                    <td style={{ fontWeight: 800 }}>Total Aset Kita</td>
                    <td
                      className="text-right tabular-nums"
                      style={{ fontWeight: 800, whiteSpace: 'nowrap' }}
                    >
                      {formatRp(totalSavings + totalGold)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <h4 className="a4-sec-title">4. Rincian Mutasi Transaksi ({monthTx.length} Item)</h4>

        {/* Mobile Card View (< 640px, hidden on desktop & print) */}
        <div className="mobile-only-list no-print">
          {monthTx.length === 0 ? (
            <div className="mobile-empty-box">
              Tidak ada mutasi transaksi pada periode {formatMonthYearID(filter.month)}.
            </div>
          ) : (
            monthTx.map((t) => {
              const pocket = state.pockets.find((p) => p.id === t.pocketId);
              const isInflow = t.type === 'income' || t.type === 'transfer_in';
              const isTransfer = t.type === 'transfer_in' || t.type === 'transfer_out';
              return (
                <div key={`m-${t.id}`} className="mobile-list-card compact">
                  <div className="mobile-list-top">
                    <span
                      className={`pill ${
                        isTransfer ? 'pill-lavender' : isInflow ? 'pill-mint' : 'pill-rose'
                      }`}
                    >
                      {t.category}
                    </span>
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
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop & Print Table View */}
        <div className="table-scroll desktop-table-wrap print-show">
          <table className="a4-table" style={{ minWidth: '580px' }}>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Kategori</th>
                <th>Catatan</th>
                <th>Kantong</th>
                <th className="text-right">Nominal</th>
              </tr>
            </thead>
            <tbody>
              {monthTx.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="text-center"
                    style={{ color: 'var(--text-muted)', padding: '20px' }}
                  >
                    Tidak ada mutasi transaksi pada periode {formatMonthYearID(filter.month)}.
                  </td>
                </tr>
              ) : (
                monthTx.map((t) => {
                  const pocket = state.pockets.find((p) => p.id === t.pocketId);
                  const isInflow = t.type === 'income' || t.type === 'transfer_in';
                  const isTransfer = t.type === 'transfer_in' || t.type === 'transfer_out';
                  return (
                    <tr key={t.id}>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--text-body)' }}>
                        {formatDateID(t.date)}
                      </td>
                      <td style={{ fontWeight: 700 }}>{t.category}</td>
                      <td style={{ color: 'var(--text-body)' }}>{t.note}</td>
                      <td style={{ color: 'var(--text-body)' }}>
                        {pocket?.name || t.pocketName || 'Umum'}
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
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="a4-footer">
          <span>Celengan Kita — Laporan Keuangan Keluarga</span>
          <span>Halaman 1 dari 1</span>
        </div>
      </div>
    </div>
  );
}
