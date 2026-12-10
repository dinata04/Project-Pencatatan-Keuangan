'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { POCKET_THEMES } from '@/data/seed';
import {
  formatDateID,
  formatRp,
  getTotalGoldBuyCost,
  getTotalGoldGrams,
  getTotalGoldValue,
  getTotalSavings,
} from '@/lib/format';
import { useApp } from '@/context/AppContext';
import { Icon } from '@/components/ui/Icon';
import { GoldPriceSlider } from '@/components/ui/GoldPriceSlider';

const MONTHS = [
  { key: '2026-07', label: 'Jul' },
  { key: '2026-08', label: 'Agu' },
  { key: '2026-09', label: 'Sep' },
  { key: '2026-10', label: 'Okt' },
  { key: '2026-11', label: 'Nov' },
  { key: '2026-12', label: 'Des' },
];

const MOBILE_TX_PAGE_SIZE = 5;

function getMobilePageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 5) {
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

export default function DashboardPage() {
  const { state } = useApp();
  const [mobileTxPage, setMobileTxPage] = useState(1);

  const totalSavings = getTotalSavings(state.pockets);
  const totalGold = getTotalGoldValue(state.golds, state.goldPrices);
  const totalNetWorth = totalSavings + totalGold;
  const totalGrams = getTotalGoldGrams(state.golds);
  const goldCost = getTotalGoldBuyCost(state.golds);
  const goldDiff = totalGold - goldCost;
  const goldPct = goldCost > 0 ? ((goldDiff / goldCost) * 100).toFixed(1) : '0.0';
  const goldPos = goldDiff >= 0;

  const decTx = state.transactions.filter((t) => t.date && t.date.startsWith('2026-12'));
  const monthIn = decTx
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const monthOut = decTx
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const surplus = monthIn - monthOut;

  const monthlyStats = MONTHS.map((m) => {
    const list = state.transactions.filter((t) => t.date && t.date.startsWith(m.key));
    return {
      key: m.key,
      label: m.label,
      inc: list.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0),
      exp: list.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0),
    };
  });
  const maxBar = Math.max(1, ...monthlyStats.map((x) => Math.max(x.inc, x.exp)));

  const cashPct = totalNetWorth > 0 ? (totalSavings / totalNetWorth) * 100 : 100;
  const goldSharePct = totalNetWorth > 0 ? (totalGold / totalNetWorth) * 100 : 0;
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const cashStroke = (cashPct / 100) * circumference;
  const goldStroke = (goldSharePct / 100) * circumference;

  const sortedTransactions = useMemo(
    () =>
      [...state.transactions].sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [state.transactions]
  );

  // Website/desktop view keeps 5 latest transactions unchanged
  const recentTransactions = useMemo(
    () => sortedTransactions.slice(0, 5),
    [sortedTransactions]
  );

  // Mobile view paginates with max 5 transactions per page
  const mobileTotalPages = Math.max(1, Math.ceil(sortedTransactions.length / MOBILE_TX_PAGE_SIZE));
  const safeMobilePage = Math.min(mobileTxPage, mobileTotalPages);

  useEffect(() => {
    if (mobileTxPage > mobileTotalPages) {
      setMobileTxPage(mobileTotalPages);
    }
  }, [mobileTxPage, mobileTotalPages]);

  const mobilePaginatedTx = useMemo(() => {
    const startIdx = (safeMobilePage - 1) * MOBILE_TX_PAGE_SIZE;
    return sortedTransactions.slice(startIdx, startIdx + MOBILE_TX_PAGE_SIZE);
  }, [sortedTransactions, safeMobilePage]);

  const mobileRangeStart =
    sortedTransactions.length === 0 ? 0 : (safeMobilePage - 1) * MOBILE_TX_PAGE_SIZE + 1;
  const mobileRangeEnd = Math.min(safeMobilePage * MOBILE_TX_PAGE_SIZE, sortedTransactions.length);

  return (
    <div className="stack-section">
      {/* SECTION 1: TOTAL ASET KITA (STATIC, NO BUTTONS, NO LINKS) */}
      <section className="hero-networth">
        <div className="hero-label">Total Aset Kita</div>
        <div className="hero-amount tabular-nums">{formatRp(totalNetWorth)}</div>
        <div className="hero-pills">
          <span className={`pill ${surplus >= 0 ? 'pill-mint' : 'pill-rose'} tabular-nums`}>
            Surplus Des 2026: {surplus >= 0 ? '+' : ''}
            {formatRp(surplus)}
          </span>
          <span className="pill pill-white tabular-nums">{state.pockets.length} Kantong Aktif</span>
          <span className="pill pill-white tabular-nums">{totalGrams.toFixed(2)} gr Emas</span>
        </div>
      </section>

      {/* SECTION 2: ASET EMAS (DIRECTLY BELOW TOTAL ASET KITA, STATIC) */}
      <section className="gold-dashboard-card">
        <div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '6px',
            }}
          >
            <span className="pill pill-gold">Aset Emas</span>
            <span className="pill pill-white" style={{ fontSize: '12.5px' }}>
              <span className="role-dot dot-pulse" style={{ background: 'var(--emerald)' }} />
              Live • {state.goldLastUpdated}
            </span>
          </div>
          <div className="kpi-value tabular-nums" style={{ fontSize: '28px' }}>
            {formatRp(totalGold)}
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '10px',
              marginTop: '8px',
            }}
          >
            <span
              style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-body)' }}
              className="tabular-nums"
            >
              Total {totalGrams.toFixed(2)} gram
            </span>
            <span className={`pill tabular-nums ${goldPos ? 'pill-mint' : 'pill-rose'}`}>
              {goldPos ? '+' : ''}
              {formatRp(goldDiff)} ({goldPos ? '+' : ''}
              {goldPct}%)
            </span>
          </div>
        </div>

        <GoldPriceSlider prices={state.goldPrices} variant="dashboard" />
      </section>

      {/* SECTION 3: PEMASUKAN & PENGELUARAN (SIDE-BY-SIDE 2 COLUMNS, STATIC) */}
      <section className="cashflow-split">
        <div className="cashflow-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <span className="kpi-label">Pemasukan Bulan Ini</span>
            <div
              className="icon-box theme-mint"
              style={{ width: '36px', height: '36px', borderRadius: '12px' }}
            >
              <Icon name="arrowDown" className="ico-btn" />
            </div>
          </div>
          <div className="kpi-value tabular-nums" style={{ color: 'var(--emerald)' }}>
            {formatRp(monthIn)}
          </div>
          <div className="kpi-foot">Desember 2026</div>
        </div>

        <div className="cashflow-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <span className="kpi-label">Pengeluaran Bulan Ini</span>
            <div
              className="icon-box theme-rose"
              style={{ width: '36px', height: '36px', borderRadius: '12px' }}
            >
              <Icon name="arrowUp" className="ico-btn" />
            </div>
          </div>
          <div className="kpi-value tabular-nums" style={{ color: 'var(--rose-600)' }}>
            {formatRp(monthOut)}
          </div>
          <div className="kpi-foot">Desember 2026</div>
        </div>
      </section>

      {/* SECTION 4: CHARTS (ARUS KAS 6 BULAN & KOMPOSISI ASET, STATIC) */}
      <section className="grid-charts">
        <div className="card">
          <div className="section-head" style={{ marginBottom: '10px' }}>
            <div>
              <h3 className="section-title">Arus Kas 6 Bulan Terakhir</h3>
              <p className="section-sub">Perbandingan pemasukan &amp; pengeluaran keluarga</p>
            </div>
            <div style={{ display: 'flex', gap: '12px', fontSize: '13px', fontWeight: 700 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: 'var(--emerald)',
                }}
              >
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '3px',
                    background: 'var(--emerald)',
                  }}
                />
                Masuk
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: 'var(--rose-600)',
                }}
              >
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '3px',
                    background: 'var(--rose-600)',
                  }}
                />
                Keluar
              </span>
            </div>
          </div>

          <div className="bar-chart">
            {monthlyStats.map((m) => {
              const hIn = Math.max(4, Math.round((m.inc / maxBar) * 145));
              const hOut = Math.max(4, Math.round((m.exp / maxBar) * 145));
              return (
                <div key={m.key} className="bar-col">
                  <div className="bar-pair">
                    <div
                      className="bar-stick bar-in"
                      style={{ height: `${hIn}px` }}
                      title={`Masuk ${m.label}: ${formatRp(m.inc)}`}
                    />
                    <div
                      className="bar-stick bar-out"
                      style={{ height: `${hOut}px` }}
                      title={`Keluar ${m.label}: ${formatRp(m.exp)}`}
                    />
                  </div>
                  <span className="bar-month">{m.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <h3 className="section-title">Komposisi Aset</h3>
          <p className="section-sub">Proporsi tabungan tunai vs emas</p>

          <div className="donut-wrap" style={{ marginTop: '12px' }}>
            <svg width="148" height="148" viewBox="0 0 148 148" aria-label="Grafik Komposisi Aset">
              <circle cx="74" cy="74" r={radius} fill="none" stroke="var(--bg-subtle)" strokeWidth="18" />
              <circle
                cx="74"
                cy="74"
                r={radius}
                fill="none"
                stroke="var(--emerald)"
                strokeWidth="18"
                strokeDasharray={`${cashStroke} ${circumference}`}
                transform="rotate(-90 74 74)"
              />
              <circle
                cx="74"
                cy="74"
                r={radius}
                fill="none"
                stroke="var(--gold-600)"
                strokeWidth="18"
                strokeDasharray={`${goldStroke} ${circumference}`}
                strokeDashoffset={-cashStroke}
                transform="rotate(-90 74 74)"
              />
              <text x="74" y="70" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--text-muted)">
                Total
              </text>
              <text x="74" y="88" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--text-jet)">
                100%
              </text>
            </svg>

            <div className="donut-legend">
              <div className="legend-row">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: 'var(--emerald)',
                    }}
                  />
                  Tabungan Tunai
                </span>
                <span className="tabular-nums" style={{ fontWeight: 800 }}>
                  {cashPct.toFixed(1)}%
                </span>
              </div>
              <div className="legend-row">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: 'var(--gold-600)',
                    }}
                  />
                  Emas Batangan
                </span>
                <span className="tabular-nums" style={{ fontWeight: 800 }}>
                  {goldSharePct.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: KANTONG TABUNGAN KELUARGA (STATIC CARDS) */}
      <section>
        <div className="section-head">
          <div>
            <h3 className="section-title">Kantong Tabungan Keluarga</h3>
            <p className="section-sub">Ringkasan saldo dan progres target setiap pos tabungan</p>
          </div>
        </div>

        <div className="grid-pockets">
          {state.pockets.length === 0 ? (
            <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '28px' }}>
              <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-body)' }}>
                Belum ada kantong tabungan di database.
              </div>
              <div style={{ fontSize: '13.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Buka menu <strong>Kantong Tabungan</strong> untuk membuat kantong pertama Anda.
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
                      alignItems: 'center',
                      gap: '12px',
                      marginBottom: '14px',
                    }}
                  >
                    <div className={`icon-box ${th.cls}`}>
                      <Icon name={p.icon} className="ico-card" />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--text-jet)' }}>
                        {p.name}
                      </div>
                      <div style={{ fontSize: '13.5px', color: 'var(--text-muted)' }}>
                        {p.desc || 'Tabungan keluarga'}
                      </div>
                    </div>
                  </div>
                  <div
                    className="tabular-nums"
                    style={{ fontSize: '23px', fontWeight: 800, color: 'var(--text-jet)' }}
                  >
                    {formatRp(p.balance)}
                  </div>
                </div>

                {p.target > 0 ? (
                  <div style={{ marginTop: '14px' }}>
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
                  <div style={{ marginTop: '14px', fontSize: '13px', color: 'var(--text-muted)' }}>
                    Tanpa target nominal
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 6: 5 RIWAYAT TRANSAKSI TERBARU */}
      <section className="card">
        <div className="section-head">
          <div>
            <h3 className="section-title">Riwayat Transaksi Terbaru</h3>
            <p className="section-sub">5 mutasi terakhir berdasarkan tanggal terbaru</p>
          </div>
          <Link href="/transactions" className="btn btn-subtle btn-sm">
            <span>Lihat Semua</span>
            <Icon name="chevronRight" className="ico-action" />
          </Link>
        </div>

        {/* Mobile Card View (< 640px): Max 5 items per page with pagination */}
        <div className="mobile-only-list">
          {mobilePaginatedTx.length === 0 ? (
            <div className="mobile-empty-box">Belum ada riwayat transaksi.</div>
          ) : (
            mobilePaginatedTx.map((t) => {
              const pocket = state.pockets.find((p) => p.id === t.pocketId);
              const author = state.users.find((u) => u.id === t.userId);
              const isTransfer = t.type === 'transfer_in' || t.type === 'transfer_out';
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
                </div>
              );
            })
          )}

          {sortedTransactions.length > MOBILE_TX_PAGE_SIZE ? (
            <div className="pagination-bar" style={{ marginTop: '6px' }}>
              <div className="pagination-info tabular-nums">
                Menampilkan <strong>{mobileRangeStart}–{mobileRangeEnd}</strong> dari{' '}
                <strong>{sortedTransactions.length}</strong> transaksi
              </div>

              <div
                className="pagination-controls"
                role="navigation"
                aria-label="Navigasi Riwayat Transaksi Mobile"
              >
                <button
                  type="button"
                  className="page-btn"
                  disabled={safeMobilePage <= 1}
                  onClick={() => setMobileTxPage((p) => Math.max(1, p - 1))}
                  aria-label="Halaman sebelumnya"
                >
                  <Icon name="chevronLeft" className="ico-action" strokeWidth={2.2} />
                </button>

                {getMobilePageNumbers(safeMobilePage, mobileTotalPages).map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span key={`m-ellipsis-${idx}`} className="page-ellipsis">
                      …
                    </span>
                  ) : (
                    <button
                      key={`m-page-${item}`}
                      type="button"
                      className={`page-btn tabular-nums ${safeMobilePage === item ? 'active' : ''}`}
                      aria-current={safeMobilePage === item ? 'page' : undefined}
                      onClick={() => setMobileTxPage(item)}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  type="button"
                  className="page-btn"
                  disabled={safeMobilePage >= mobileTotalPages}
                  onClick={() => setMobileTxPage((p) => Math.min(mobileTotalPages, p + 1))}
                  aria-label="Halaman berikutnya"
                >
                  <Icon name="chevronRight" className="ico-action" strokeWidth={2.2} />
                </button>
              </div>
            </div>
          ) : null}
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
                <th className="text-right">Nominal</th>
              </tr>
            </thead>
            <tbody>
              {recentTransactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="text-center"
                    style={{ padding: '28px', color: 'var(--text-muted)' }}
                  >
                    Belum ada riwayat transaksi.
                  </td>
                </tr>
              ) : (
                recentTransactions.map((t) => {
                  const pocket = state.pockets.find((p) => p.id === t.pocketId);
                  const author = state.users.find((u) => u.id === t.userId);
                  const isTransfer = t.type === 'transfer_in' || t.type === 'transfer_out';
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
    </div>
  );
}
