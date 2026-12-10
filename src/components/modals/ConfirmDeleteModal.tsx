'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  detail?: React.ReactNode;
  onCancel: () => void;
  onConfirm: () => Promise<boolean | void> | boolean | void;
}

export function ConfirmDeleteModal({
  open,
  title,
  description,
  detail,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const result = await onConfirm();
      if (result !== false) {
        onCancel();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={title}
      onClose={() => {
        if (!submitting) onCancel();
      }}
    >
      <div className="confirm-delete-body">
        <div className="confirm-delete-icon">
          <Icon name="trash" className="ico-card" strokeWidth={2.1} />
        </div>
        <div className="confirm-delete-text">{description}</div>
      </div>

      {detail ? <div className="confirm-delete-detail">{detail}</div> : null}

      <div className="confirm-delete-actions">
        <button
          type="button"
          className="btn btn-subtle"
          style={{ flex: 1 }}
          disabled={submitting}
          onClick={onCancel}
        >
          Batal
        </button>
        <button
          type="button"
          className="btn btn-danger"
          style={{ flex: 1, opacity: submitting ? 0.7 : 1 }}
          disabled={submitting}
          onClick={handleConfirm}
        >
          {submitting ? 'Menghapus...' : 'Hapus'}
        </button>
      </div>
    </Modal>
  );
}
