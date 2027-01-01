'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  formatDateID,
  formatMonthYearID,
  formatRp,
  getActivePaydayYearMonth,
  getPaydayCycleForMonth,
  getTotalGoldGrams,
  getTotalGoldValue,
  getTotalSavings,
} from '@/lib/format';
import { useApp } from '@/context/AppContext';
import { ApiClientError, downloadMonthlyReportPdf } from '@/services/apiClient';
import { Icon } from '@/components/ui/Icon';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { Select } from '@/components/ui/Select';
import { MonthPicker } from '@/components/ui/MonthPicker';
import type { ReportFilters } from '@/types/finance';

export default function ReportsPage() {
  const { state, showToast } = useApp();

  const [filter, setFilter] = useState<ReportFilters>(() => ({
    month: getActivePaydayYearMonth(),
    pocketId: 'all',
    userId: 'all',
  }));
  const [generatedAt, setGeneratedAt] = useState('');
  const [exporting, setExporting] = useState(false);

  const selectedCycle = useMemo(() => {
    const [yearStr, monthStr] = filter.month.split('-');
    const now = new Date();
    const year = Number(yearStr) || now.getFullYear();
    const month = Number(monthStr) || now.getMonth() + 1;
    return getPaydayCycleForMonth(year, month);
  }, [filter.month]);

  useEffect(() => {
    setGeneratedAt(
      new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
    );
  }, [filter]);

  const monthTx = useMemo(() => {
    return state.transactions
      .filter((t) => t.date && t.date >= selectedCycle.startDate && t.date <= selectedCycle.endDate)
      .filter((t) => filter.pocketId === 'all' || t.pocketId === filter.pocketId)
      .filter((t) => filter.userId === 'all' || t.userId === filter.userId)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [state.transactions, selectedCycle, filter.pocketId, filter.userId]);

  const incomeTx = useMemo(() => monthTx.filter((t) => t.type === 'income'), [monthTx]);
  const expenseTx = useMemo(() => monthTx.filter((t) => t.type === 'expense'), [monthTx]);

  const totalIn = incomeTx.reduce((sum, t) => sum + Number(t.amount), 0);
  const totalOut = expenseTx.reduce((sum, t) => sum + Number(t.amount), 0);
  const net = totalIn - totalOut;
  const savingsRateNum = totalIn > 0 ? (net / totalIn) * 100 : 0;
  const savingsRate = savingsRateNum.toFixed(1);
  const expenseRatioNum = totalIn > 0 ? Math.min(100, (totalOut / totalIn) * 100) : totalOut > 0 ? 100 : 0;
  const savedBarPct = totalIn > 0 ? Math.max(0, 100 - expenseRatioNum) : 0;

  const savingsStatus =
    totalIn === 0 && totalOut === 0
      ? 'Belum ada data'
      : savingsRateNum >= 30
        ? 'Sangat Sehat'
        : savingsRateNum >= 20
          ? 'Sehat (≥ 20%)'
          : savingsRateNum >= 10
            ? 'Cukup Baik'
            : net >= 0
              ? 'Perlu Ditingkatkan'
              : 'Defisit';

  const { expenseCats, incomeCats } = useMemo(() => {
    const map: Record<string, { type: 'income' | 'expense'; cat: string; val: number; count: number }> = {};
    monthTx
      .filter((t) => t.type === 'income' || t.type === 'expense')
      .forEach((t) => {
        const type = t.type as 'income' | 'expense';
        const key = `${type}|${t.category}`;
        if (!map[key]) {
          map[key] = { type, cat: t.category, val: 0, count: 0 };
        }
        map[key].val += Number(t.amount);
        map[key].count += 1;
      });

    const all = Object.entries(map).map(([key, item]) => {
      const base = item.type === 'income' ? totalIn : totalOut;
      const pctNum = base > 0 ? (item.val / base) * 100 : 0;
      return {
        key,
        ...item,
        pctNum,
        pct: pctNum.toFixed(1),
      };
    });

    return {
      expenseCats: all.filter((x) => x.type === 'expense').sort((a, b) => b.val - a.val),
      incomeCats: all.filter((x) => x.type === 'income').sort((a, b) => b.val - a.val),
    };
  }, [monthTx, totalIn, totalOut]);

  const totalSavings = getTotalSavings(state.pockets);
  const totalGold = getTotalGoldValue(state.golds, state.goldPrices);
  const totalGrams = getTotalGoldGrams(state.golds);
  const totalAssets = totalSavings + totalGold;
  const cashShareNum = totalAssets > 0 ? (totalSavings / totalAssets) * 100 : 100;
  const goldShareNum = totalAssets > 0 ? (totalGold / totalAssets) * 100 : 0;

  const activePocketName =
    filter.pocketId !== 'all'
      ? state.pockets.find((p) => p.id === filter.pocketId)?.name || null
      : null;
  const activeUserName =
    filter.userId !== 'all'
      ? state.users.find((u) => u.id === filter.userId)?.name || null
      : null;

  const exportReportPDF = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const [yearStr, monthStr] = filter.month.split('-');
      const now = new Date();
      await downloadMonthlyReportPdf({
        year: Number(yearStr) || now.getFullYear(),
        month: Number(monthStr) || now.getMonth() + 1,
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
        {/* SIMPLE HEADER: ONLY LOGO, TITLE, AND PERIOD */}
        <header className="a4-header-simple">
          <div className="a4-brand-simple">
            <div className="brand-logo-box a4-brand-logo">
              <BrandLogo size={32} />
            </div>
            <span className="a4-brand-name">Celengan Kita</span>
          </div>

          <div className="a4-title-block">
            <h3 className="a4-doc-title">Laporan Keuangan Bulanan</h3>
            <p className="a4-doc-period">
              Periode: {formatMonthYearID(filter.month)} ({selectedCycle.rangeLabel})
            </p>
          </div>
        </header>

        {activePocketName || activeUserName ? (
          <div className="a4-scope-bar">
            <span className="a4-scope-label">Cakupan:</span>
            {activePocketName ? <span className="pill pill-lavender">{activePocketName}</span> : null}
            {activeUserName ? <span className="pill pill-mint">{activeUserName}</span> : null}
          </div>
        ) : null}

        {/* SECTION 1: RINGKASAN ARUS KAS */}
        <section className="a4-section">
          <div className="a4-sec-head">
            <h4 className="a4-sec-title">1. Ringkasan Arus Kas</h4>
            <span className={`pill ${net >= 0 ? 'pill-mint' : 'pill-rose'}`}>
              {net >= 0 ? 'Surplus' : 'Defisit'}
            </span>
          </div>

          <div className="a4-kpi-grid">
            <div className="mini-stat a4-kpi-card" style={{ background: 'var(--mint-50)' }}>
              <div className="a4-kpi-label">Pemasukan</div>
              <div className="tabular-nums a4-kpi-val" style={{ color: 'var(--emerald)' }}>
                {formatRp(totalIn)}
              </div>
              <div className="a4-kpi-sub">{incomeTx.length} transaksi masuk</div>
            </div>

            <div className="mini-stat a4-kpi-card" style={{ background: 'var(--rose-50)' }}>
              <div className="a4-kpi-label">Pengeluaran</div>
              <div className="tabular-nums a4-kpi-val" style={{ color: 'var(--rose-600)' }}>
                {formatRp(totalOut)}
              </div>
              <div className="a4-kpi-sub">
                {expenseTx.length} transaksi • {expenseRatioNum.toFixed(0)}% pemasukan
              </div>
            </div>

            <div className="mini-stat a4-kpi-card" style={{ background: 'var(--bg-subtle)' }}>
              <div className="a4-kpi-label">Arus Kas Bersih</div>
              <div
                className="tabular-nums a4-kpi-val"
                style={{ color: net >= 0 ? 'var(--emerald)' : 'var(--rose-600)' }}
              >
                {net >= 0 ? '+' : ''}
                {formatRp(net)}
              </div>
              <div className="a4-kpi-sub">{net >= 0 ? 'Sisa dana tersimpan' : 'Melebihi pemasukan'}</div>
            </div>

            <div className="mini-stat a4-kpi-card" style={{ background: 'var(--lavender-50)' }}>
              <div className="a4-kpi-label">Rasio Tabungan</div>
              <div className="tabular-nums a4-kpi-val" style={{ color: 'var(--lavender-600)' }}>
                {savingsRate}%
              </div>
              <div className="a4-kpi-sub">{savingsStatus}</div>
            </div>
          </div>

          {totalIn > 0 || totalOut > 0 ? (
            <div className="a4-ratio-box">
              <div className="a4-ratio-head">
                <span className="a4-ratio-title">Proporsi Penggunaan Pemasukan</span>
                <span className="tabular-nums a4-ratio-legend">
                  <span style={{ color: 'var(--rose-600)' }}>
                    Keluar {expenseRatioNum.toFixed(1)}%
                  </span>
                  <span>•</span>
                  <span style={{ color: 'var(--emerald)' }}>
                    Tersimpan {savedBarPct.toFixed(1)}%
                  </span>
                </span>
              </div>
              <div className="a4-stacked-bar">
                <div
                  className="a4-stacked-seg seg-expense"
                  style={{ width: `${expenseRatioNum}%` }}
                />
                <div
                  className="a4-stacked-seg seg-savings"
                  style={{ width: `${savedBarPct}%` }}
                />
              </div>
            </div>
          ) : null}
        </section>

        {/* SECTION 2 & 3: ALOKASI KATEGORI & POSISI ASET */}
        <section className="grid-2 a4-two-col">
          {/* 2. Rekapitulasi Kategori */}
          <div className="a4-panel">
            <h4 className="a4-sec-title" style={{ marginTop: 0 }}>
              2. Rekapitulasi Kategori
            </h4>

            {expenseCats.length === 0 && incomeCats.length === 0 ? (
              <div className="mobile-empty-box">Belum ada mutasi pada periode ini.</div>
            ) : (
              <div className="a4-cat-groups">
                {expenseCats.length > 0 ? (
                  <div className="a4-cat-group">
                    <div className="a4-cat-group-head">
                      <span style={{ color: 'var(--rose-600)' }}>Pengeluaran</span>
                      <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {formatRp(totalOut)}
                      </span>
                    </div>
                    {expenseCats.map((r) => (
                      <div key={r.key} className="a4-cat-item">
                        <div className="a4-cat-row">
                          <span className="a4-cat-name">
                            <span className="a4-dot" style={{ background: 'var(--rose-600)' }} />
                            <span>{r.cat}</span>
                            <span className="a4-count-chip">{r.count}x</span>
                          </span>
                          <span className="a4-cat-nums tabular-nums">
                            <strong>{formatRp(r.val)}</strong>
                            <span className="a4-cat-pct">{r.pct}%</span>
                          </span>
                        </div>
                        <div className="a4-mini-bar">
                          <div
                            className="a4-mini-fill fill-rose"
                            style={{ width: `${Math.max(4, Math.min(100, r.pctNum))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {incomeCats.length > 0 ? (
                  <div className="a4-cat-group">
                    <div className="a4-cat-group-head">
                      <span style={{ color: 'var(--emerald)' }}>Pemasukan</span>
                      <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {formatRp(totalIn)}
                      </span>
                    </div>
                    {incomeCats.map((r) => (
                      <div key={r.key} className="a4-cat-item">
                        <div className="a4-cat-row">
                          <span className="a4-cat-name">
                            <span className="a4-dot" style={{ background: 'var(--emerald)' }} />
                            <span>{r.cat}</span>
                            <span className="a4-count-chip">{r.count}x</span>
                          </span>
                          <span className="a4-cat-nums tabular-nums">
                            <strong>{formatRp(r.val)}</strong>
                            <span className="a4-cat-pct">{r.pct}%</span>
                          </span>
                        </div>
                        <div className="a4-mini-bar">
                          <div
                            className="a4-mini-fill fill-mint"
                            style={{ width: `${Math.max(4, Math.min(100, r.pctNum))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* 3. Posisi & Komposisi Aset */}
          <div className="a4-panel">
            <h4 className="a4-sec-title" style={{ marginTop: 0 }}>
              3. Posisi &amp; Komposisi Aset
            </h4>

            <div className="a4-asset-split">
              <div className="a4-ratio-head">
                <span style={{ color: 'var(--emerald)', fontWeight: 700, fontSize: '12.5px' }}>
                  Tunai {cashShareNum.toFixed(1)}%
                </span>
                <span style={{ color: 'var(--gold-600)', fontWeight: 700, fontSize: '12.5px' }}>
                  Emas {goldShareNum.toFixed(1)}%
                </span>
              </div>
              <div className="a4-stacked-bar">
                <div
                  className="a4-stacked-seg seg-savings"
                  style={{ width: `${cashShareNum}%` }}
                />
                <div className="a4-stacked-seg seg-gold" style={{ width: `${goldShareNum}%` }} />
              </div>
            </div>

            <div className="a4-asset-list">
              {state.pockets.map((p) => {
                const share = totalAssets > 0 ? ((p.balance / totalAssets) * 100).toFixed(1) : '0.0';
                return (
                  <div key={p.id} className="a4-asset-row">
                    <div style={{ minWidth: 0 }}>
                      <div className="a4-asset-name">{p.name}</div>
                      <div className="a4-asset-sub tabular-nums">Porsi {share}%</div>
                    </div>
                    <div className="a4-asset-val tabular-nums">{formatRp(p.balance)}</div>
                  </div>
                );
              })}

              <div className="a4-asset-row is-gold">
                <div style={{ minWidth: 0 }}>
                  <div className="a4-asset-name" style={{ color: 'var(--gold-900)' }}>
                    Aset Emas ({totalGrams.toFixed(2)} gr)
                  </div>
                  <div className="a4-asset-sub tabular-nums" style={{ color: 'var(--gold-600)' }}>
                    Porsi {goldShareNum.toFixed(1)}% • Valuasi live
                  </div>
                </div>
                <div className="a4-asset-val tabular-nums" style={{ color: 'var(--gold-900)' }}>
                  {formatRp(totalGold)}
                </div>
              </div>
            </div>

            <div className="a4-asset-total">
              <span>Total Aset Kita</span>
              <span className="tabular-nums">{formatRp(totalAssets)}</span>
            </div>
          </div>
        </section>

        {/* SECTION 4: RINCIAN MUTASI TRANSAKSI */}
        <section className="a4-section">
          <div className="a4-sec-head">
            <h4 className="a4-sec-title" style={{ margin: 0 }}>
              4. Rincian Mutasi Transaksi ({monthTx.length})
            </h4>
            {monthTx.length > 0 ? (
              <div className="a4-tx-summary tabular-nums">
                <span style={{ color: 'var(--emerald)' }}>+{formatRp(totalIn)}</span>
                <span>/</span>
                <span style={{ color: 'var(--rose-600)' }}>-{formatRp(totalOut)}</span>
              </div>
            ) : null}
          </div>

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
                        <td>
                          <span
                            className={`a4-cat-badge ${
                              isTransfer ? 'badge-lavender' : isInflow ? 'badge-mint' : 'badge-rose'
                            }`}
                          >
                            {t.category}
                          </span>
                        </td>
                        <td style={{ color: 'var(--text-body)' }}>{t.note || '-'}</td>
                        <td style={{ color: 'var(--text-body)', whiteSpace: 'nowrap' }}>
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
        </section>

        <div className="a4-footer">
          <span>Celengan Kita</span>
          <span className="tabular-nums">
            {generatedAt ? `Dicetak ${generatedAt} WIB • ` : ''}Halaman 1 dari 1
          </span>
        </div>
      </div>
    </div>
  );
}
