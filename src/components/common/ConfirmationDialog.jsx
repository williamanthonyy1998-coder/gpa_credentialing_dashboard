import React from 'react';
import Modal from './Modal';

export default function ConfirmationDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel
}) {
  if (!open) return null;
  return (
    <Modal title={title} onClose={busy ? undefined : onCancel}>
      <p className="dir-confirm-copy">{message}</p>
      <div className="modal-actions">
        <button type="button" className="btn ghost" disabled={busy} onClick={onCancel}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`btn ${tone === 'danger' ? 'danger' : 'primary'}`}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
