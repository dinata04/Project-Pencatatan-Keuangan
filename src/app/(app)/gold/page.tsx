'use client';

import React, { useState } from 'react';
import {
  formatDateID,
  formatRp,
  getGoldValuation,
  getTotalGoldBuyCost,
  getTotalGoldGrams,
  getTotalGoldValue,
} from '@/lib/format';
import { useApp } from '@/context/AppContext';
import { Icon } from '@/components/ui/Icon';
import { GoldPriceSlider } from '@/components/ui/GoldPriceSlider';
import { GoldModal } from '@/components/modals/GoldModal';
import { ConfirmDeleteModal } from '@/components/modals/ConfirmDeleteModal';
import type { GoldAsset } from '@/types/finance';

export default function GoldPage() {
  const { state, isAdmin, simulateLiveGoldPrices, deleteGold } = useApp();

  const [goldModalOpen, setGoldModalOpen] = useState(false);
  const [editingGold, setEditingGold] = useState<GoldAsset | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GoldAsset | null>(null);
  const [syncingPrices, setSyncingPrices] = useState(false);

  const handleSyncPrices = async () => {
    if (syncingPrices) return;
    setSyncingPrices(true);
    await simulateLiveGoldPrices();
    setSyncingPrices(false);
  };

  const totalGrams = getTotalGoldGrams(state.golds);
  const totalVal = getTotalGoldValue(state.golds, state.goldPrices);
  const totalCost = getTotalGoldBuyCost(state.golds);
  const diff = totalVal - totalCost;
  const pct = totalCost > 0 ? ((diff / totalCost) * 100).toFixed(1) : '0.0';
  const isProfit = diff >= 0;

  return (
    <div className="stack-section">
      <div className="gold-banner">
        <div className="gold-banner-head">
          <div className="gold-live-status">
            <span className="gold-live-left">
              <span className="role-dot dot-pulse" style={{ background: 'var(--emerald)' }} />
              <span>Harga Live</span>
            </span>
            <span className="gold-live-time tabular-nums">{state.goldLastUpdated}</span>
          </div>

          <div className={`gold-banner-actions ${isAdmin ? 'has-two' : ''}`}>
            <button
              type="button"
              className="btn btn-white btn-sm gold-action-btn"
              disabled={syncingPrices}
              style={{ opacity: syncingPrices ? 0.7 : 1 }}
              onClick={handleSyncPrices}
            >
              <Icon name="refresh" className="ico-action" />
              <span>{syncingPrices ? 'Sinkron...' : 'Update Harga'}</span>
            </button>
            {isAdmin ? (
              <button
                type="button"
                className="btn btn-primary btn-sm gold-action-btn"
                onClick={() => {
                  setEditingGold(null);
                  setGoldModalOpen(true);
                }}
              >
                <Icon name="plus" className="ico-action" />
                <span>Tambah Emas</span>
              </button>
            ) : null}
          </div>
        </div>

        <GoldPriceSlider prices={state.goldPrices} variant="gold" />
      </div>

      <div className="grid-3">
        <div className="card">
          <div className="kpi-label">Total Berat Emas</div>
          <div className="kpi-value tabular-nums">
            {totalGrams.toFixed(2)}{' '}
            <span style={{ fontSize: '15px', color: 'var(--text-muted)' }}>gram</span>
          </div>
          <div className="kpi-foot">{state.golds.length} catatan kepemilikan</div>
        </div>

        <div className="card">
          <div className="kpi-label">Estimasi Nilai Saat Ini</div>
          <div className="kpi-value tabular-nums">{formatRp(totalVal)}</div>
          <div className="kpi-foot" style={{ color: 'var(--lavender-600)' }}>
            Mengikuti harga buyback live
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">Estimasi Profit / Loss</div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '8px',
              marginTop: '4px',
            }}
          >
            <span
              className="kpi-value tabular-nums"
              style={{ marginTop: 0, color: isProfit ? 'var(--emerald)' : 'var(--rose-600)' }}
            >
              {isProfit ? '+' : ''}
              {formatRp(diff)}
            </span>
            <span className={`pill tabular-nums ${isProfit ? 'pill-mint' : 'pill-rose'}`}>
              {isProfit ? '+' : ''}
              {pct}%
            </span>
          </div>
          <div className="kpi-foot tabular-nums">Modal beli: {formatRp(totalCost)}</div>
        </div>
      </div>

      <div className="card">
        <h3 className="section-title" style={{ marginBottom: '16px' }}>
          Daftar Kepemilikan Emas Batangan
        </h3>
        {/* Mobile Card View (< 640px) */}
        <div className="mobile-only-list">
          {state.golds.length === 0 ? (
            <div className="mobile-empty-box">Belum ada aset emas tercatat.</div>
          ) : (
            state.golds.map((g) => {
              const cur = getGoldValuation(g, state.goldPrices);
              const buy = Number(g.buyPrice) || 0;
              const d = buy > 0 ? cur - buy : 0;
              const dp = buy > 0 ? ((d / buy) * 100).toFixed(1) : '0.0';
              const pos = d >= 0;

              return (
                <div key={`m-${g.id}`} className="mobile-list-card">
                  <div className="mobile-list-top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span className="pill pill-gold">{g.brand}</span>
                      <span className="tabular-nums" style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-jet)' }}>
                        {g.grams} gr × {g.pieces} kpg
                      </span>
                    </div>
                    {buy > 0 ? (
                      <span className={`pill tabular-nums ${pos ? 'pill-mint' : 'pill-rose'}`}>
                        {pos ? '+' : ''}
                        {dp}%
                      </span>
                    ) : null}
                  </div>

                  <div className="mobile-list-top" style={{ marginTop: '4px' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>
                        Nilai Real-time
                      </div>
                      <div className="tabular-nums mobile-list-amount" style={{ color: 'var(--text-jet)' }}>
                        {formatRp(cur)}
                      </div>
                    </div>
                    {buy > 0 ? (
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>
                          Profit / Loss
                        </div>
                        <div
                          className="tabular-nums"
                          style={{
                            fontSize: '14px',
                            fontWeight: 800,
                            color: pos ? 'var(--emerald)' : 'var(--rose-600)',
                          }}
                        >
                          {pos ? '+' : ''}
                          {formatRp(d)}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div className="mobile-list-meta">
                    <span>Beli: {formatDateID(g.buyDate)}</span>
                    {buy > 0 ? (
                      <>
                        <span>•</span>
                        <span className="tabular-nums">Modal: {formatRp(buy)}</span>
                      </>
                    ) : null}
                    {g.note ? (
                      <>
                        <span>•</span>
                        <span>{g.note}</span>
                      </>
                    ) : null}
                  </div>

                  {isAdmin ? (
                    <div className="mobile-list-foot">
                      <span className="tabular-nums" style={{ fontSize: '12.5px', color: 'var(--text-muted)', fontWeight: 600 }}>
                        Total {(g.grams * g.pieces).toFixed(2)} gr
                      </span>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit"
                          aria-label="Edit aset emas"
                          onClick={() => {
                            setEditingGold(g);
                            setGoldModalOpen(true);
                          }}
                        >
                          <Icon name="edit" className="ico-action" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="Hapus"
                          aria-label="Hapus aset emas"
                          onClick={() => setDeleteTarget(g)}
                        >
                          <Icon name="trash" className="ico-action" />
                        </button>
                      </div>
                    </div>
                  ) : null}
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
                <th>Merk &amp; Catatan</th>
                <th>Berat × Keping</th>
                <th>Tgl Beli</th>
                <th className="text-right">Harga Beli</th>
                <th className="text-right">Nilai Real-time</th>
                <th className="text-right">Profit / Loss</th>
                {isAdmin ? <th className="text-right">Aksi</th> : null}
              </tr>
            </thead>
            <tbody>
              {state.golds.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdmin ? 7 : 6}
                    className="text-center"
                    style={{ padding: '28px', color: 'var(--text-muted)' }}
                  >
                    Belum ada aset emas tercatat.
                  </td>
                </tr>
              ) : (
                state.golds.map((g) => {
                  const cur = getGoldValuation(g, state.goldPrices);
                  const buy = Number(g.buyPrice) || 0;
                  const d = buy > 0 ? cur - buy : 0;
                  const dp = buy > 0 ? ((d / buy) * 100).toFixed(1) : '0.0';
                  const pos = d >= 0;

                  return (
                    <tr key={g.id}>
                      <td>
                        <span className="pill pill-gold" style={{ marginBottom: '5px' }}>
                          {g.brand}
                        </span>
                        <div style={{ fontSize: '14px', color: 'var(--text-muted)' }}>
                          {g.note || '-'}
                        </div>
                      </td>
                      <td className="tabular-nums">
                        <div style={{ fontWeight: 700 }}>
                          {g.grams} gr × {g.pieces} kpg
                        </div>
                        <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                          Total {(g.grams * g.pieces).toFixed(2)} gr
                        </div>
                      </td>
                      <td style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-body)' }}>
                        {formatDateID(g.buyDate)}
                      </td>
                      <td
                        className="text-right tabular-nums"
                        style={{ color: 'var(--text-muted)', fontWeight: 600 }}
                      >
                        {buy > 0 ? formatRp(buy) : '-'}
                      </td>
                      <td className="text-right tabular-nums" style={{ fontWeight: 800 }}>
                        {formatRp(cur)}
                      </td>
                      <td className="text-right tabular-nums">
                        {buy > 0 ? (
                          <>
                            <span className={`pill ${pos ? 'pill-mint' : 'pill-rose'}`}>
                              {pos ? '+' : ''}
                              {dp}%
                            </span>
                            <div
                              style={{
                                fontSize: '13px',
                                fontWeight: 700,
                                marginTop: '4px',
                                color: pos ? 'var(--emerald)' : 'var(--rose-600)',
                              }}
                            >
                              {pos ? '+' : ''}
                              {formatRp(d)}
                            </div>
                          </>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>-</span>
                        )}
                      </td>
                      {isAdmin ? (
                        <td className="text-right">
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              type="button"
                              className="icon-btn"
                              title="Edit"
                              onClick={() => {
                                setEditingGold(g);
                                setGoldModalOpen(true);
                              }}
                            >
                              <Icon name="edit" className="ico-action" />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              title="Hapus"
                              onClick={() => setDeleteTarget(g)}
                            >
                              <Icon name="trash" className="ico-action" />
                            </button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <GoldModal
        open={goldModalOpen}
        gold={editingGold}
        onClose={() => setGoldModalOpen(false)}
      />

      <ConfirmDeleteModal
        open={!!deleteTarget}
        title="Hapus Aset Emas?"
        description={
          <>
            Apakah Anda yakin ingin menghapus kepemilikan emas{' '}
            <strong>{deleteTarget?.brand}</strong> dari portofolio keluarga?
          </>
        }
        detail={
          deleteTarget ? (
            <div className="confirm-delete-meta">
              <div>
                <span className="confirm-delete-label">Berat × Keping</span>
                <strong className="tabular-nums">
                  {deleteTarget.grams} gr × {deleteTarget.pieces} kpg (
                  {(deleteTarget.grams * deleteTarget.pieces).toFixed(2)} gr)
                </strong>
              </div>
              <div>
                <span className="confirm-delete-label">Nilai Saat Ini</span>
                <strong className="tabular-nums">
                  {formatRp(getGoldValuation(deleteTarget, state.goldPrices))}
                </strong>
              </div>
              <div>
                <span className="confirm-delete-label">Tanggal Beli</span>
                <strong>{formatDateID(deleteTarget.buyDate)}</strong>
              </div>
            </div>
          ) : null
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => (deleteTarget ? deleteGold(deleteTarget.id) : false)}
      />
    </div>
  );
}
