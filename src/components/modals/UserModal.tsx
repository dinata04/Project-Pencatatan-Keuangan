'use client';

import React, { useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import type { FamilyStatus, User, UserRole } from '@/types/finance';

interface UserModalProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
}

export function UserModal({ open, user, onClose }: UserModalProps) {
  const { saveUser } = useApp();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('Member');
  const [familyStatus, setFamilyStatus] = useState<FamilyStatus>('Kepala Keluarga');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(user ? user.name : '');
    setEmail(user ? user.email : '');
    setPassword('');
    setRole(user ? user.role : 'Member');
    setFamilyStatus(user ? user.familyStatus : 'Kepala Keluarga');
    setSubmitting(false);
  }, [open, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const ok = await saveUser(
      {
        name,
        email,
        password: user ? undefined : password,
        role,
        familyStatus,
      },
      user?.id || null
    );
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      title={user ? 'Edit Anggota Keluarga' : 'Tambah Anggota Keluarga'}
      subtitle={
        user ? 'Perbarui profil atau peran anggota.' : 'Buat akun baru beserta kata sandi awal.'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="user-name" className="form-label">
            Nama Lengkap
          </label>
          <input
            id="user-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Misal: Dinda Putri"
            className="input-field"
          />
        </div>

        <div className="form-group">
          <label htmlFor="user-email" className="form-label">
            Email
          </label>
          <input
            id="user-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="dinda@keluarga.id"
            className="input-field"
          />
        </div>

        {!user ? (
          <div className="form-group">
            <label htmlFor="user-password" className="form-label">
              Kata Sandi Sementara
            </label>
            <input
              id="user-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="input-field"
            />
          </div>
        ) : null}

        <div className="form-group">
          <label htmlFor="user-family-status" className="form-label">
            Status
          </label>
          <Select
            id="user-family-status"
            value={familyStatus}
            onChange={(val) => setFamilyStatus(val as FamilyStatus)}
            options={[
              { value: 'Kepala Keluarga', label: 'Kepala Keluarga' },
              { value: 'Istri', label: 'Istri' },
              { value: 'Anak', label: 'Anak' },
            ]}
          />
        </div>

        <div className="form-group">
          <label htmlFor="user-role" className="form-label">
            Peran (Role)
          </label>
          <Select
            id="user-role"
            value={role}
            onChange={(val) => setRole(val as UserRole)}
            options={[
              { value: 'Member', label: 'Member', sublabel: 'Akses terbatas' },
              { value: 'Admin', label: 'Admin', sublabel: 'Akses penuh' },
            ]}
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
            {submitting ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
