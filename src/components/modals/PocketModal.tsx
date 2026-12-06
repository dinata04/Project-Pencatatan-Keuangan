'use client';

import React, { useEffect, useState } from 'react';
import { POCKET_ICONS, POCKET_THEMES } from '@/data/seed';
import { useApp } from '@/context/AppContext';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import type { Pocket, PocketIconName, PocketTheme } from '@/types/finance';

interface PocketModalProps {
  open: boolean;
  pocket: Pocket | null;
  onClose: () => void;
}

export function PocketModal({ open, pocket, onClose }: PocketModalProps) {
  const { savePocket } = useApp();

  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [balance, setBalance] = useState('0');
  const [target, setTarget] = useState('');
  const [theme, setTheme] = useState<PocketTheme>('mint');
  const [iconName, setIconName] = useState<PocketIconName>('shield');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(pocket ? pocket.name : '');
    setDesc(pocket ? pocket.desc : '');
    setBalance('0');
    setTarget(pocket ? String(pocket.target || '') : '');
    setTheme(pocket ? pocket.theme : 'mint');
    setIconName(pocket ? pocket.icon : 'shield');
    setSubmitting(false);
  }, [open, pocket]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const ok = await savePocket(
      {
        name,
        desc,
        balance: pocket ? undefined : Number(balance) || 0,
        target: Number(target) || 0,
        theme,
        icon: iconName,
      },
      pocket?.id || null
    );
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      title={pocket ? 'Edit Kantong Tabungan' : 'Buat Kantong Tabungan Baru'}
      subtitle="Atur pos tabungan keluarga secara dinamis."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="pocket-name" className="form-label">
            Nama Tabungan
          </label>
          <input
            id="pocket-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Misal: Dana Pendidikan"
            className="input-field"
          />
        </div>

        <div className="form-group">
          <label htmlFor="pocket-desc" className="form-label">
            Deskripsi (Opsional)
          </label>
          <input
            id="pocket-desc"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Catatan singkat tujuan tabungan"
            className="input-field"
          />
        </div>

        <div className="grid-2" style={{ gap: '12px', marginBottom: '16px' }}>
          {!pocket ? (
            <div>
              <label htmlFor="pocket-balance" className="form-label">
                Saldo Awal (Rp)
              </label>
              <input
                id="pocket-balance"
                type="number"
                min={0}
                step={1000}
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="input-field tabular-nums"
              />
            </div>
          ) : null}
          <div>
            <label htmlFor="pocket-target" className="form-label">
              Target Nominal (Opsional)
            </label>
            <input
              id="pocket-target"
              type="number"
              min={0}
              step={1000}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="Misal: 50000000"
              className="input-field tabular-nums"
            />
          </div>
        </div>

        <div className="grid-2" style={{ gap: '12px', marginBottom: '16px' }}>
          <div>
            <label htmlFor="pocket-theme" className="form-label">
              Warna Tema
            </label>
            <Select
              id="pocket-theme"
              value={theme}
              onChange={(val) => setTheme(val as PocketTheme)}
              tone={theme === 'mint' ? 'mint' : theme === 'gold' ? 'gold' : 'default'}
              options={(Object.entries(POCKET_THEMES) as Array<[PocketTheme, { label: string }]>).map(
                ([key, cfg]) => ({
                  value: key,
                  label: cfg.label,
                })
              )}
            />
          </div>
          <div>
            <label htmlFor="pocket-icon" className="form-label">
              Ikon
            </label>
            <Select
              id="pocket-icon"
              value={iconName}
              onChange={(val) => setIconName(val as PocketIconName)}
              tone={theme === 'mint' ? 'mint' : theme === 'gold' ? 'gold' : 'default'}
              options={POCKET_ICONS.map((ic) => ({
                value: ic.id,
                label: ic.label,
              }))}
            />
          </div>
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
            {submitting ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}