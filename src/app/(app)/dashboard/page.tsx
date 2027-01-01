'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { POCKET_THEMES } from '@/data/seed';
import {
  formatDateID,
  formatRp,
  getPaydayCycle,
  getRecentPaydayCycles,
  getTotalGoldBuyCost,
  getTotalGoldGrams,
  getTotalGoldValue,
  getTotalSavings,
} from '@/lib/format';
import { useApp } from '@/context/AppContext';
import { Icon } from '@/components/ui/Icon';
import { Select } from '@/components/ui/Select';
import { GoldPriceSlider } from '@/components/ui/GoldPriceSlider';

export default function DashboardPage() {
  const { state, currentUser } = useApp();
  const [cashflowRange, setCashflowRange] = useState<'3' | '6' | '12'>('6');
  const [hoveredBarKey, setHoveredBarKey] = useState<string | null>(null);

  const currentCycle = useMemo(() => getPaydayCycle(), []);
  const recentCycles = useMemo(() => getRecentPaydayCycles(Number(cashflowRange)), [cashflowRange]);

  const greetingInfo = useMemo(() => {
    const now = new Date();
    const hour = now.getHours();
    let salutation = 'Selamat malam';
    if (hour >= 4 && hour < 11) salutation = 'Selamat pagi';
    else if (hour >= 11 && hour < 15) salutation = 'Selamat siang';
    else if (hour >= 15 && hour < 18) salutation = 'Selamat sore';

    const dateLabel = now.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    return { salutation, dateLabel };
  }, []);

  const totalSavings = getTotalSavings(state.pockets);
  const totalGold = getTotalGoldValue(state.golds, state.goldPrices);
  const totalNetWorth = totalSavings + totalGold;
  const totalGrams = getTotalGoldGrams(state.golds);
  const goldCost = getTotalGoldBuyCost(state.golds);
  const goldDiff = totalGold - goldCost;
  const goldPct = goldCost > 0 ? ((goldDiff / goldCost) * 100).toFixed(1) : '0.0';
  const goldPos = goldDiff >= 0;

  const periodTx = state.transactions.filter(
    (t) => t.date && t.date >= currentCycle.startDate && t.date <= currentCycle.endDate
  );
  const monthIn = periodTx
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const monthOut = periodTx
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const surplus = monthIn - monthOut;

  const monthlyStats = recentCycles.map((c) => {
    const list = state.transactions.filter(
      (t) => t.date && t.date >= c.startDate && t.date <= c.endDate
    );
    return {
      key: c.key,
      label: c.shortLabel,
      range: c.rangeLabel,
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

  const recentTransactions = useMemo(
    () =>
      [...state.transactions]
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, 5),
    [state.transactions]
  );

  return (
    <div className="stack-section">
      {/* GREETING HERO BANNER (FOREST & MINT STYLE) */}
      <section className="greeting-hero">
        <div className="greeting-hero-copy">
          <h2 className="greeting-hero-title">
            {greetingInfo.salutation}, {currentUser?.name || 'Keluarga'}!
          </h2>
          <p className="greeting-hero-sub">
            Semoga hari ini penuh berkah dan kondisi keuangan keluarga kita semakin sehat.
          </p>
          <div className="greeting-date-pill">
            <Icon name="calendar" className="ico-action" />
            <span>{greetingInfo.dateLabel}</span>
          </div>
        </div>

        <div className="greeting-hero-art" aria-hidden="true">
          <svg
            viewBox="0 0 380 145"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ width: '100%', height: 'auto', display: 'block' }}
          >
            {/* Soft green hills */}
            <ellipse cx="110" cy="145" rx="120" ry="48" fill="#C7DEC9" />
            <ellipse cx="290" cy="148" rx="135" ry="52" fill="#B2D2B6" />
            {/* Cozy pastel house left */}
            <rect x="42" y="74" width="46" height="38" rx="3" fill="#F9F4E8" />
            <path d="M36 76L65 52L94 76H36Z" fill="#7FA989" />
            <rect x="52" y="84" width="10" height="10" rx="2" fill="#D4E6D8" />
            <rect x="68" y="84" width="10" height="10" rx="2" fill="#D4E6D8" />
            {/* Cozy pastel house right */}
            <rect x="292" y="68" width="52" height="44" rx="3" fill="#FBF6EC" />
            <path d="M286 70L318 44L350 70H286Z" fill="#6E9C7B" />
            <rect x="303" y="80" width="11" height="12" rx="2" fill="#D4E6D8" />
            <rect x="322" y="80" width="11" height="12" rx="2" fill="#D4E6D8" />
            {/* Trees */}
            <circle cx="24" cy="96" r="18" fill="#8FB996" />
            <circle cx="360" cy="92" r="20" fill="#7CA984" />
            {/* Father */}
            <path d="M168 145C168 112 180 96 200 96C220 96 232 112 232 145" fill="#2E7D54" />
            <circle cx="200" cy="68" r="21" fill="#F4C7A6" />
            <path
              d="M179 64C179 50 189 42 201 42C214 42 222 50 221 63C216 56 208 53 200 53C191 53 184 57 179 64Z"
              fill="#2A2623"
            />
            <circle cx="193" cy="68" r="2" fill="#2A2623" />
            <circle cx="207" cy="68" r="2" fill="#2A2623" />
            <path
              d="M194 76C197 80 203 80 206 76"
              stroke="#2A2623"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Mother */}
            <path d="M226 145C226 114 238 98 256 98C274 98 286 114 286 145" fill="#F2E4CE" />
            <path
              d="M234 68C234 50 245 43 257 43C270 43 282 53 282 74C282 88 276 98 270 100L234 95V68Z"
              fill="#3B2B23"
            />
            <circle cx="256" cy="70" r="19" fill="#F6CCA9" />
            <path
              d="M238 66C243 56 254 53 268 57C272 58 274 63 275 67C268 61 254 58 238 66Z"
              fill="#3B2B23"
            />
            <circle cx="250" cy="70" r="1.9" fill="#2A2623" />
            <circle cx="262" cy="70" r="1.9" fill="#2A2623" />
            <path
              d="M251 77C254 81 259 81 262 77"
              stroke="#2A2623"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* Son (left) */}
            <path d="M128 145C128 122 138 112 152 112C166 112 176 122 176 145" fill="#349664" />
            <circle cx="152" cy="92" r="15" fill="#F4C7A6" />
            <path
              d="M137 90C137 79 144 74 153 74C162 74 168 80 167 90C162 84 156 82 151 82C145 82 141 85 137 90Z"
              fill="#2A2623"
            />
            <circle cx="147" cy="92" r="1.6" fill="#2A2623" />
            <circle cx="157" cy="92" r="1.6" fill="#2A2623" />
            <path
              d="M148 98C150 101 154 101 156 98"
              stroke="#2A2623"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {/* Daughter (front right) */}
            <path d="M206 145C206 126 215 118 228 118C241 118 250 126 250 145" fill="#F2994A" />
            <circle cx="228" cy="100" r="14" fill="#F6CCA9" />
            <path
              d="M214 98C214 88 221 83 228 83C236 83 242 89 242 99C237 93 233 91 228 91C223 91 218 93 214 98Z"
              fill="#3B2B23"
            />
            <circle cx="223.5" cy="100" r="1.5" fill="#2A2623" />
            <circle cx="232.5" cy="100" r="1.5" fill="#2A2623" />
            <path
              d="M224.5 105.5C226.5 108 229.5 108 231.5 105.5"
              stroke="#2A2623"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </section>

      {/* SECTION 1: TOTAL ASET KITA (STATIC, NO BUTTONS, NO LINKS) */}
      <section className="hero-networth">
        <div className="hero-label">Total Aset Kita</div>
        <div className="hero-amount tabular-nums">{formatRp(totalNetWorth)}</div>
        <div className="hero-pills">
          <span className={`pill ${surplus >= 0 ? 'pill-mint' : 'pill-rose'} tabular-nums`}>
            {surplus >= 0 ? 'Surplus' : 'Defisit'} ({currentCycle.shortRange}): {surplus >= 0 ? '+' : ''}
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
            <span className="pill pill-white pill-wrap" style={{ fontSize: '12.5px' }}>
              <span className="role-dot dot-pulse" style={{ background: 'var(--emerald)' }} />
              <span>Live • {state.goldLastUpdated}</span>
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
            <span className="kpi-label">Pemasukan Periode Ini</span>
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
          <div className="kpi-foot">{currentCycle.rangeLabel}</div>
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
            <span className="kpi-label">Pengeluaran Periode Ini</span>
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
          <div className="kpi-foot">{currentCycle.rangeLabel}</div>
        </div>
      </section>

      {/* SECTION 4: CHARTS (ARUS KAS & KOMPOSISI ASET) */}
      <section className="grid-charts">
        <div className="card">
          <div className="cashflow-chart-head">
            <div className="cashflow-chart-title-wrap">
              <span className="icon-box theme-mint cashflow-chart-ico">
                <Icon name="trendingUp" className="ico-btn" strokeWidth={2.2} />
              </span>
              <div>
                <h3 className="section-title">Arus Kas</h3>
                <p className="section-sub">Cut-off gajian tgl 25 setiap bulan</p>
              </div>
            </div>

            <div className="cashflow-chart-controls">
              <div className="cashflow-legend">
                <span className="cashflow-legend-item" style={{ color: 'var(--emerald)' }}>
                  <span className="cashflow-legend-dot" style={{ background: 'var(--emerald)' }} />
                  Masuk
                </span>
                <span className="cashflow-legend-item" style={{ color: 'var(--rose-600)' }}>
                  <span className="cashflow-legend-dot" style={{ background: 'var(--rose-600)' }} />
                  Keluar
                </span>
              </div>

              <div className="cashflow-range-select">
                <Select
                  ariaLabel="Filter Periode Arus Kas"
                  value={cashflowRange}
                  onChange={(val) => {
                    setCashflowRange(val as '3' | '6' | '12');
                    setHoveredBarKey(null);
                  }}
                  tone="mint"
                  options={[
                    { value: '3', label: '3 Bulan Terakhir' },
                    { value: '6', label: '6 Bulan Terakhir' },
                    { value: '12', label: '1 Tahun Terakhir' },
                  ]}
                />
              </div>
            </div>
          </div>

          <div className={`bar-chart-scroll ${cashflowRange === '12' ? 'is-scrollable' : ''}`}>
            <div
              className={`bar-chart ${cashflowRange === '12' ? 'is-compact' : ''}`}
              style={{ ['--bar-cols' as string]: monthlyStats.length }}
              onPointerLeave={(e) => {
                if (e.pointerType === 'mouse') setHoveredBarKey(null);
              }}
            >
              {monthlyStats.map((m, idx) => {
                const hIn = Math.max(4, Math.round((m.inc / maxBar) * 140));
                const hOut = Math.max(4, Math.round((m.exp / maxBar) * 140));
                const isHovered = hoveredBarKey === m.key;
                const tooltipAlign =
                  idx <= 1
                    ? 'align-left'
                    : idx >= monthlyStats.length - 2
                      ? 'align-right'
                      : 'align-center';

                return (
                  <div
                    key={m.key}
                    className={`bar-col ${isHovered ? 'is-hovered' : ''}`}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') setHoveredBarKey(m.key);
                    }}
                    onClick={() => setHoveredBarKey((prev) => (prev === m.key ? null : m.key))}
                  >
                    <div className={`bar-tooltip ${tooltipAlign} ${isHovered ? 'visible' : ''}`}>
                      <div className="bar-tooltip-title">{m.range}</div>
                      <div className="bar-tooltip-row">
                        <span className="bar-tooltip-label">
                          <span className="bar-tooltip-dot" style={{ background: '#4ADE80' }} />
                          Masuk
                        </span>
                        <span className="tabular-nums bar-tooltip-val">{formatRp(m.inc)}</span>
                      </div>
                      <div className="bar-tooltip-row">
                        <span className="bar-tooltip-label">
                          <span className="bar-tooltip-dot" style={{ background: '#F87171' }} />
                          Keluar
                        </span>
                        <span className="tabular-nums bar-tooltip-val">{formatRp(m.exp)}</span>
                      </div>
                    </div>

                    <div className="bar-pair">
                      <div className="bar-stick bar-in" style={{ height: `${hIn}px` }} />
                      <div className="bar-stick bar-out" style={{ height: `${hOut}px` }} />
                    </div>
                    <span className="bar-month">{m.label}</span>
                  </div>
                );
              })}
            </div>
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

        {/* Mobile Card View (< 640px): 5 latest transactions, no pagination */}
        <div className="mobile-only-list">
          {recentTransactions.length === 0 ? (
            <div className="mobile-empty-box">Belum ada riwayat transaksi.</div>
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
