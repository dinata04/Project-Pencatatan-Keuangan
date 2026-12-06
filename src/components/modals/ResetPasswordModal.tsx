'use client';

import React, { useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { Modal } from '@/components/ui/Modal';
import type { User } from '@/types/finance';

interface ResetPasswordModalProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
}

export function ResetPasswordModal({ open, user, onClose }: ResetPasswordModalProps) {
  const { resetUserPassword } = useApp();
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setNewPassword('');
      setSubmitting(false);
    }
  }, [open, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || submitting) return;
    setSubmitting(true);
    const ok = await resetUserPassword(user.id, newPassword);
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open && !!user}
      title="Reset Kata Sandi"
      subtitle={user ? `Atur ulang kata sandi untuk ${user.name} (${user.email}).` : undefined}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="reset-new-password" className="form-label">
            Kata Sandi Baru
          </label>
          <input
            id="reset-new-password"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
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
            {submitting ? 'Menyimpan...' : 'Simpan Sandi'}
          </button>
        </div>
      </form>
    </Modal>
  );
}