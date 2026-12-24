import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, ExternalLink, Trash2, Share2 } from 'lucide-react';
import { api } from '../api.js';
import { useToast } from '../components/Toast.jsx';

export default function SharesPage() {
  const toast = useToast();
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const res = await api.get('/api/shares');
      setShares(res.shares || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const copyLink = async (token) => {
    const url = `${window.location.origin}/share/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Copied share link!');
    } catch {
      toast.info(url);
    }
  };

  const revoke = async (id) => {
    try {
      const res = await api.post(`/api/shares/${id}/revoke`);
      setShares((prev) => prev.map((s) => (s.id === id ? { ...s, ...res.share } : s)));
      toast.success('Share link revoked.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Shared Recipes & Relative Links</h1>
          <p>Review every recipe link shared with relatives, see view counts, copy URLs, or revoke access.</p>
        </div>
        <Link to="/recipes" className="btn btn-primary btn-sm">
          <Share2 size={14} /> Pick a Recipe to Share
        </Link>
      </div>

      {loading ? (
        <div className="empty-state">
          <p className="muted">Loading shared links…</p>
        </div>
      ) : shares.length === 0 ? (
        <div className="empty-state">
          <h3 style={{ fontSize: 20, marginBottom: 6 }}>No shared recipes yet</h3>
          <p className="muted mb-3">Open any recipe and click “Share” to create a private read-only link for relatives.</p>
          <Link to="/recipes" className="btn btn-primary">Browse Recipes</Link>
        </div>
      ) : (
        <div className="card" style={{ padding: 8 }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Recipe</th>
                  <th>Shared With</th>
                  <th>Status</th>
                  <th>Views</th>
                  <th>Expires</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shares.map((s) => {
                  const revoked = Boolean(s.revoked_at);
                  const expired = s.expires_at && new Date(s.expires_at).getTime() < Date.now();
                  return (
                    <tr key={s.id} style={{ opacity: revoked ? 0.6 : 1 }}>
                      <td>
                        <Link to={`/recipes/${s.recipe_id}`} style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, color: 'var(--ink)' }}>
                          {s.recipe_title}
                        </Link>
                        <div className="muted" style={{ fontSize: 12 }}>
                          Shared by {s.created_by_name}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{s.recipient_name || 'Family Link'}</div>
                        {s.recipient_email && <div className="muted" style={{ fontSize: 12 }}>{s.recipient_email}</div>}
                      </td>
                      <td>
                        {revoked ? (
                          <span className="badge badge-warm">Revoked</span>
                        ) : expired ? (
                          <span className="badge badge-warm">Expired</span>
                        ) : (
                          <span className="badge badge-sage">Active</span>
                        )}
                      </td>
                      <td className="font-mono">{s.view_count}</td>
                      <td className="text-sm muted">
                        {s.expires_at ? new Date(s.expires_at).toLocaleDateString() : 'Never'}
                      </td>
                      <td>
                        <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                          {!revoked && !expired && (
                            <>
                              <button className="icon-btn" title="Copy link" onClick={() => copyLink(s.token)}>
                                <Copy size={14} />
                              </button>
                              <a className="icon-btn" href={`/share/${s.token}`} target="_blank" rel="noreferrer" title="Open link">
                                <ExternalLink size={14} />
                              </a>
                              <button className="icon-btn" title="Revoke" style={{ color: 'var(--danger)' }} onClick={() => revoke(s.id)}>
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
