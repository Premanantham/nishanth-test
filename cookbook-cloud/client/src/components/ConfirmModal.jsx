import React from 'react';
import { X, AlertTriangle } from 'lucide-react';

export default function ConfirmModal({ title, description, confirmLabel = 'Confirm', danger = false, onConfirm, onCancel, busy = false }) {
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-panel" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="between mb-2">
          <div className="row">
            {danger && <AlertTriangle size={18} color="var(--danger)" />}
            <h3 style={{ fontSize: 19 }}>{title}</h3>
          </div>
          <button className="icon-btn" onClick={onCancel} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>
        <p className="muted text-sm mb-3">{description}</p>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
