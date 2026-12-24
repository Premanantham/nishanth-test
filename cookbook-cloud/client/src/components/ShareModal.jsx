import React, { useEffect, useState } from 'react';
import { Copy, Link2, Share2, Trash2, X, ExternalLink } from 'lucide-react';
import { api } from '../api.js';
import { useToast } from './Toast.jsx';

export default function ShareModal({ recipe, onClose }) {
  const toast = useToast();
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [message, setMessage] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('30');
  const [creating, setCreating] = useState(false);
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadShares = async () => {
    try {
      const data = await api.get(`/api/shares?recipe_id=${recipe.id}`);
      setShares(data.shares || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShares();
  }, [recipe.id]);

  const buildUrl = (token) => `${window.location.origin}/share/${token}`;

  const handleCopy = async (token) => {
    try {
      await navigator.clipboard.writeText(buildUrl(token));
      toast.success('Share link copied to clipboard.');
    } catch {
      toast.info(buildUrl(token));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const data = await api.post('/api/shares', {
        recipe_id: recipe.id,
        recipient_name: recipientName,
        recipient_email: recipientEmail,
        message,
        expires_in_days: expiresInDays === 'never' ? null : Number(expiresInDays),
      });
      setShares((prev) => [data.share, ...prev]);
      setRecipientName('');
      setRecipientEmail('');
      setMessage('');
      await handleCopy(data.share.token);
      toast.success('Private share link created!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id) => {
    try {
      const data = await api.post(`/api/shares/${id}/revoke`);
      setShares((prev) => prev.map((s) => (s.id === id ? { ...s, ...data.share } : s)));
      toast.success('Share link revoked.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Share recipe">
        <div className="between mb-3">
          <div className="row">
            <Share2 size={18} color="var(--accent)" />
            <h3 style={{ fontSize: 20 }}>Share with Relatives</h3>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <p className="muted text-sm mb-3">
          Create a read-only link for <strong>{recipe.title}</strong>. Relatives don’t need an account to view or print it, and you can revoke access anytime.
        </p>

        <form onSubmit={handleCreate} className="stack card-subtle mb-3">
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="share-recipient">Relative / Recipient Name</label>
              <input
                id="share-recipient"
                className="input"
                placeholder="e.g., Aunt Clara"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="share-email">Email (optional log)</label>
              <input
                id="share-email"
                type="email"
                className="input"
                placeholder="clara@example.com"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="share-message">Personal Note (optional)</label>
            <textarea
              id="share-message"
              className="textarea"
              style={{ minHeight: 68 }}
              placeholder="Thought you’d love having Abuela’s exact measurements before Sunday!"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <div className="between" style={{ flexWrap: 'wrap' }}>
            <div className="row" style={{ gap: 8 }}>
              <label htmlFor="share-exp" className="text-sm" style={{ fontWeight: 600 }}>Expires:</label>
              <select
                id="share-exp"
                className="select"
                style={{ width: 'auto' }}
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
              >
                <option value="7">In 7 days</option>
                <option value="30">In 30 days</option>
                <option value="90">In 90 days</option>
                <option value="never">Never expires</option>
              </select>
            </div>
            <button className="btn btn-primary" type="submit" disabled={creating}>
              <Link2 size={15} /> {creating ? 'Creating…' : 'Create & Copy Link'}
            </button>
          </div>
        </form>

        <h4 style={{ fontSize: 15, marginBottom: 10 }}>Existing Share Links</h4>
        {loading ? (
          <p className="muted text-sm">Loading share history…</p>
        ) : shares.length === 0 ? (
          <p className="muted text-sm">No links created for this recipe yet.</p>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            {shares.map((s) => {
              const revoked = Boolean(s.revoked_at);
              const expired = s.expires_at && new Date(s.expires_at).getTime() < Date.now();
              return (
                <div key={s.id} className="card" style={{ padding: 12, opacity: revoked ? 0.6 : 1 }}>
                  <div className="between" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="row-wrap" style={{ gap: 6 }}>
                        <strong style={{ fontSize: 13.5 }}>{s.recipient_name || 'Family Share Link'}</strong>
                        {revoked ? (
                          <span className="badge badge-warm">Revoked</span>
                        ) : expired ? (
                          <span className="badge badge-warm">Expired</span>
                        ) : (
                          <span className="badge badge-sage">Active</span>
                        )}
                      </div>
                      <div className="muted text-sm mt-1">
                        {s.view_count} view{s.view_count === 1 ? '' : 's'}
                        {s.expires_at ? ` · Expires ${new Date(s.expires_at).toLocaleDateString()}` : ' · No expiry'}
                      </div>
                    </div>
                    {!revoked && !expired && (
                      <div className="row" style={{ gap: 5 }}>
                        <button className="icon-btn" title="Copy link" onClick={() => handleCopy(s.token)}>
                          <Copy size={14} />
                        </button>
                        <a className="icon-btn" href={`/share/${s.token}`} target="_blank" rel="noreferrer" title="Open shared page">
                          <ExternalLink size={14} />
                        </a>
                        <button className="icon-btn" title="Revoke link" onClick={() => handleRevoke(s.id)} style={{ color: 'var(--danger)' }}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
