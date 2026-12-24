import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Clock, Users, Printer, Lightbulb, ScrollText, Minus, Plus, Timer } from 'lucide-react';
import { api, assetUrl } from '../api.js';
import { BrandMark } from '../components/Layout.jsx';
import { formatMinutes, scaleIngredientQuantity } from '../utils/recipeMath.js';

export default function SharedPublicPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [targetServings, setTargetServings] = useState(4);

  useEffect(() => {
    api
      .get(`/api/shares/public/${token}`)
      .then((res) => {
        setData(res);
        setTargetServings(res.recipe?.servings || 4);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div style={{ maxWidth: 820, margin: '60px auto', padding: '0 20px' }}>
        <div className="empty-state">Opening shared family recipe…</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div style={{ maxWidth: 640, margin: '80px auto', padding: '0 20px', textAlign: 'center' }}>
        <div className="card stack" style={{ alignItems: 'center', padding: 36 }}>
          <BrandMark />
          <h1 style={{ fontSize: 26 }}>Link unavailable</h1>
          <p className="muted">{error || 'This recipe link could not be found.'}</p>
          <Link to="/" className="btn btn-primary mt-2">Go to CookbookCloud</Link>
        </div>
      </div>
    );
  }

  const { share, recipe } = data;
  const baseServings = Number(recipe.servings) || 4;
  const isScaled = Math.abs(targetServings - baseServings) > 0.01;
  const imgSrc = assetUrl(recipe.original_image_path || recipe.processed_image_path);

  return (
    <div style={{ maxWidth: 980, margin: '0 auto', padding: '26px 20px 64px' }}>
      <header className="between no-print mb-3" style={{ flexWrap: 'wrap' }}>
        <Link to="/" className="row" style={{ gap: 10, color: 'inherit', textDecoration: 'none' }}>
          <BrandMark />
          <div>
            <div className="brand-title">CookbookCloud</div>
            <div className="brand-sub">{share.family_name}</div>
          </div>
        </Link>
        <button className="btn btn-secondary btn-sm" onClick={() => window.print()}>
          <Printer size={14} /> Print Recipe Card
        </button>
      </header>

      {(share.message || share.recipient_name) && (
        <div className="story-callout mb-3">
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#8a6019', marginBottom: 4 }}>
            Shared with {share.recipient_name || 'you'} by {share.shared_by_name}
          </div>
          {share.message && (
            <p style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontSize: 15.5 }}>
              “{share.message}”
            </p>
          )}
        </div>
      )}

      <div className="card mb-3">
        <div className="row-wrap mb-2" style={{ gap: 8 }}>
          <span className="badge badge-accent">{recipe.category_name}</span>
          {recipe.origin_year && <span className="badge badge-brass">Est. {recipe.origin_year}</span>}
          {recipe.tags?.map((t) => <span key={t} className="badge badge-warm">{t}</span>)}
        </div>
        <h1 style={{ fontSize: 'clamp(28px, 3.6vw, 40px)', marginBottom: 8 }}>{recipe.title}</h1>
        {recipe.description && <p style={{ color: 'var(--ink-secondary)', fontSize: 16 }}>{recipe.description}</p>}
        <div className="row-wrap mt-3" style={{ gap: 20, fontSize: 13.5, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
          <span className="row" style={{ gap: 6 }}><Clock size={15} color="var(--accent)" /> Prep: <strong>{formatMinutes(recipe.prep_time_min)}</strong></span>
          <span className="row" style={{ gap: 6 }}><Timer size={15} color="var(--accent)" /> Cook: <strong>{formatMinutes(recipe.cook_time_min)}</strong></span>
          <span className="row" style={{ gap: 6 }}><Users size={15} color="var(--accent)" /> Base Yield: <strong>{baseServings}</strong></span>
        </div>
      </div>

      <div className={imgSrc ? 'detail-layout' : 'stack'}>
        <div className="stack">
          <div className="card">
            <h2 style={{ fontSize: 22, marginBottom: 12 }}>Ingredients</h2>
            <div className="scaler-bar no-print">
              <strong className="text-sm">Servings:</strong>
              <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => setTargetServings((s) => Math.max(1, s - 1))}><Minus size={13} /></button>
              <span className="font-mono" style={{ minWidth: 26, textAlign: 'center', fontWeight: 700 }}>{targetServings}</span>
              <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => setTargetServings((s) => Math.min(200, s + 1))}><Plus size={13} /></button>
              {[1, 2, 3].map((m) => (
                <button key={m} className={`tag-pill ${Math.abs(targetServings - baseServings * m) < 0.01 ? 'active' : ''}`} onClick={() => setTargetServings(baseServings * m)}>
                  {m}×
                </button>
              ))}
            </div>
            <ul className="ingredient-list">
              {recipe.ingredients?.map((ing) => (
                <li key={ing.id} className="ingredient-item" style={{ cursor: 'default' }}>
                  <span>
                    <span className={`ing-qty ${isScaled && ing.quantity != null ? 'scaled' : ''}`}>
                      {scaleIngredientQuantity(ing, baseServings, targetServings)}
                    </span>{' '}
                    {ing.unit && <strong>{ing.unit}</strong>} {ing.name}
                    {ing.notes && <span className="muted"> — {ing.notes}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h2 style={{ fontSize: 22, marginBottom: 12 }}>Instructions</h2>
            <div className="step-list">
              {recipe.steps?.map((st, idx) => (
                <div key={st.id} className="step-row" style={{ cursor: 'default' }}>
                  <span className="step-num">{idx + 1}</span>
                  <div>
                    <p>{st.instruction}</p>
                    {st.timer_minutes && <span className="badge badge-warm mt-1"><Timer size={12} /> {st.timer_minutes} min</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {recipe.tips && (
            <div className="tip-callout">
              <div className="row mb-1" style={{ color: 'var(--sage)', fontWeight: 700 }}><Lightbulb size={17} /> Cooking Tips</div>
              <p>{recipe.tips}</p>
            </div>
          )}

          {recipe.story && (
            <div className="story-callout">
              <div className="row mb-1" style={{ color: '#8a6019', fontWeight: 700 }}><ScrollText size={17} /> Family Story</div>
              <p style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic' }}>“{recipe.story}”</p>
              {recipe.story_author && <div className="muted text-sm mt-2">— {recipe.story_author}</div>}
            </div>
          )}
        </div>

        {imgSrc && (
          <div className="card">
            <h3 style={{ fontSize: 16, marginBottom: 10 }}>Original Handwritten Card</h3>
            <img src={imgSrc} alt={recipe.title} style={{ width: '100%', borderRadius: 10, border: '1px solid var(--border)' }} />
          </div>
        )}
      </div>
    </div>
  );
}
