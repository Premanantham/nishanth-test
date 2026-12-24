import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Users,
  Heart,
  Share2,
  Printer,
  Edit3,
  Trash2,
  Download,
  Lightbulb,
  ScrollText,
  ZoomIn,
  Minus,
  Plus,
  Check,
  Timer,
  ScanLine,
  X,
} from 'lucide-react';
import { api, assetUrl } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import ShareModal from '../components/ShareModal.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import { formatMinutes, recipeToMarkdown, scaleIngredientQuantity } from '../utils/recipeMath.js';

export default function RecipeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [recipe, setRecipe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [targetServings, setTargetServings] = useState(4);
  const [checkedIngredients, setCheckedIngredients] = useState({});
  const [doneSteps, setDoneSteps] = useState({});
  const [imageMode, setImageMode] = useState('original'); // original | processed
  const [lightboxSrc, setLightboxSrc] = useState(null);
  const [showShare, setShowShare] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showRawOcr, setShowRawOcr] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/api/recipes/${id}`)
      .then((res) => {
        setRecipe(res.recipe);
        setTargetServings(res.recipe.servings || 4);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleToggleFavorite = async () => {
    try {
      const res = await api.post(`/api/recipes/${recipe.id}/favorite`);
      setRecipe((prev) => ({
        ...prev,
        is_favorite: res.is_favorite,
        favorite_count: res.favorite_count,
      }));
      toast.success(res.is_favorite ? 'Added to favorites.' : 'Removed from favorites.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.del(`/api/recipes/${recipe.id}`);
      toast.success('Recipe removed from your cookbook.');
      navigate('/recipes');
    } catch (err) {
      toast.error(err.message);
      setDeleting(false);
    }
  };

  const handleExportMarkdown = () => {
    const md = recipeToMarkdown(recipe, targetServings);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${recipe.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported recipe as Markdown.');
  };

  if (loading) {
    return (
      <div className="empty-state">
        <p className="muted">Opening recipe card…</p>
      </div>
    );
  }

  if (error || !recipe) {
    return (
      <div className="empty-state">
        <h2 style={{ fontSize: 22, marginBottom: 8 }}>{error || 'Recipe not found'}</h2>
        <Link to="/recipes" className="btn btn-secondary">Back to Recipes</Link>
      </div>
    );
  }

  const baseServings = Number(recipe.servings) || 4;
  const isScaled = Math.abs(targetServings - baseServings) > 0.01;
  const hasOriginal = Boolean(recipe.original_image_path);
  const hasProcessed = Boolean(recipe.processed_image_path) && recipe.processed_image_path !== recipe.original_image_path;
  const shownImage = assetUrl(
    imageMode === 'processed' && recipe.processed_image_path
      ? recipe.processed_image_path
      : recipe.original_image_path || recipe.processed_image_path
  );

  return (
    <div>
      <div className="between no-print mb-3" style={{ flexWrap: 'wrap' }}>
        <Link to="/recipes" className="row text-sm muted" style={{ fontWeight: 500 }}>
          <ArrowLeft size={15} /> Back to All Recipes
        </Link>

        <div className="row-wrap">
          <button
            className={`btn btn-sm ${recipe.is_favorite ? 'btn-primary' : 'btn-secondary'}`}
            onClick={handleToggleFavorite}
          >
            <Heart size={14} fill={recipe.is_favorite ? 'currentColor' : 'none'} />
            {recipe.is_favorite ? 'Favorited' : 'Favorite'}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowShare(true)}>
            <Share2 size={14} /> Share
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> Print Card
          </button>
          <button className="btn btn-secondary btn-sm" onClick={handleExportMarkdown}>
            <Download size={14} /> Export .md
          </button>
          {recipe.can_edit && (
            <>
              <Link to={`/recipes/${recipe.id}/edit`} className="btn btn-secondary btn-sm">
                <Edit3 size={14} /> Edit
              </Link>
              <button className="btn btn-danger btn-sm" onClick={() => setShowDelete(true)}>
                <Trash2 size={14} /> Delete
              </button>
            </>
          )}
        </div>
      </div>

      {/* Editorial Recipe Header */}
      <div className="card mb-3">
        <div className="row-wrap mb-2" style={{ gap: 8 }}>
          <span
            className="badge"
            style={{
              background: `${recipe.category_color || '#B84A32'}1a`,
              color: recipe.category_color || '#B84A32',
            }}
          >
            {recipe.category_name}
          </span>
          <span className="badge badge-warm">{recipe.difficulty}</span>
          {recipe.source_type === 'ocr' && (
            <span className="badge badge-sage">
              <ScanLine size={12} /> Digitized via OCR
              {recipe.ocr_confidence ? ` (${recipe.ocr_confidence}%)` : ''}
            </span>
          )}
          {recipe.origin_year && <span className="badge badge-brass">Est. {recipe.origin_year}</span>}
        </div>

        <h1 style={{ fontSize: 'clamp(28px, 3.6vw, 40px)', marginBottom: 8 }}>{recipe.title}</h1>
        {recipe.description && (
          <p style={{ fontSize: 16, color: 'var(--ink-secondary)', maxWidth: 740, marginBottom: 14 }}>
            {recipe.description}
          </p>
        )}

        <div className="row-wrap" style={{ gap: 20, paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: 13.5 }}>
          <span className="row" style={{ gap: 6 }}>
            <Clock size={16} color="var(--accent)" />
            <span>Prep: <strong>{formatMinutes(recipe.prep_time_min)}</strong></span>
          </span>
          <span className="row" style={{ gap: 6 }}>
            <Timer size={16} color="var(--accent)" />
            <span>Cook: <strong>{formatMinutes(recipe.cook_time_min)}</strong></span>
          </span>
          <span className="row" style={{ gap: 6 }}>
            <Users size={16} color="var(--accent)" />
            <span>Base yield: <strong>{baseServings} servings</strong></span>
          </span>
          <span className="muted" style={{ marginLeft: 'auto', fontSize: 12.5 }}>
            Added by <strong>{recipe.author_name}</strong>
            {recipe.updated_by_name && recipe.updated_at !== recipe.created_at
              ? ` · Last edited by ${recipe.updated_by_name}`
              : ''}
          </span>
        </div>

        {recipe.tags?.length > 0 && (
          <div className="row-wrap mt-2" style={{ gap: 6 }}>
            {recipe.tags.map((t) => (
              <Link key={t} to={`/recipes?tag=${encodeURIComponent(t)}`} className="badge badge-warm" style={{ textDecoration: 'none' }}>
                {t}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Main Content Layout: Ingredients/Steps alongside Original Handwritten Card */}
      <div className={shownImage ? 'detail-layout' : 'stack'}>
        <div className="stack">
          {/* Serving Size Scaler + Ingredients */}
          <section className="card">
            <div className="between mb-2" style={{ flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: 22 }}>Ingredients</h2>
              <span className="muted text-sm no-print">Tap to check off as you prep</span>
            </div>

            <div className="scaler-bar no-print" aria-label="Serving size adjuster">
              <strong className="text-sm" style={{ color: 'var(--ink-secondary)' }}>Servings:</strong>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 30, height: 30 }}
                  onClick={() => setTargetServings((s) => Math.max(1, Math.round((s - 1) * 10) / 10))}
                  aria-label="Decrease servings"
                >
                  <Minus size={14} />
                </button>
                <span className="font-mono" style={{ minWidth: 32, textAlign: 'center', fontWeight: 700, fontSize: 16 }}>
                  {targetServings}
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 30, height: 30 }}
                  onClick={() => setTargetServings((s) => Math.min(200, Math.round((s + 1) * 10) / 10))}
                  aria-label="Increase servings"
                >
                  <Plus size={14} />
                </button>
              </div>
              <div className="row-wrap" style={{ gap: 5, marginLeft: 'auto' }}>
                {[0.5, 1, 2, 3].map((mult) => {
                  const val = Math.max(0.5, Math.round(baseServings * mult * 10) / 10);
                  const active = Math.abs(targetServings - val) < 0.01;
                  return (
                    <button
                      key={mult}
                      type="button"
                      className={`tag-pill ${active ? 'active' : ''}`}
                      onClick={() => setTargetServings(val)}
                    >
                      {mult === 0.5 ? '½×' : `${mult}×`}
                    </button>
                  );
                })}
              </div>
            </div>

            {isScaled && (
              <div className="alert alert-warn mb-2 text-sm">
                Scaled from {baseServings} → <strong>{targetServings} servings</strong>. Highlighted quantities are automatically adjusted.
              </div>
            )}

            {recipe.ingredients?.length > 0 ? (
              <ul className="ingredient-list">
                {recipe.ingredients.map((ing) => {
                  const qtyDisplay = scaleIngredientQuantity(ing, baseServings, targetServings);
                  const checked = Boolean(checkedIngredients[ing.id]);
                  return (
                    <li
                      key={ing.id}
                      className={`ingredient-item ${checked ? 'checked' : ''}`}
                      onClick={() => setCheckedIngredients((p) => ({ ...p, [ing.id]: !p[ing.id] }))}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {}}
                        style={{ marginTop: 4, accentColor: 'var(--sage)' }}
                        aria-label={`Mark ${ing.name} ready`}
                      />
                      <span>
                        {qtyDisplay && (
                          <span className={`ing-qty ${isScaled && ing.quantity != null ? 'scaled' : ''}`}>
                            {qtyDisplay}
                          </span>
                        )}{' '}
                        {ing.unit && <strong>{ing.unit}</strong>} {ing.name}
                        {ing.notes && <span className="muted"> — {ing.notes}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="muted text-sm">No ingredients listed yet.</p>
            )}
          </section>

          {/* Cooking Instructions */}
          <section className="card">
            <div className="between mb-3">
              <h2 style={{ fontSize: 22 }}>Cooking Instructions</h2>
              <span className="muted text-sm no-print">Click any step to mark complete</span>
            </div>
            {recipe.steps?.length > 0 ? (
              <div className="step-list">
                {recipe.steps.map((st, idx) => {
                  const done = Boolean(doneSteps[st.id]);
                  return (
                    <div
                      key={st.id}
                      className={`step-row ${done ? 'done' : ''}`}
                      onClick={() => setDoneSteps((p) => ({ ...p, [st.id]: !p[st.id] }))}
                    >
                      <span className="step-num">{done ? <Check size={15} /> : idx + 1}</span>
                      <div style={{ flex: 1 }}>
                        <p className="step-text" style={{ fontSize: 15.5, lineHeight: 1.6 }}>
                          {st.instruction}
                        </p>
                        {st.timer_minutes && (
                          <span className="badge badge-warm mt-1">
                            <Timer size={12} /> {st.timer_minutes} min
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="muted text-sm">No cooking instructions added yet.</p>
            )}
          </section>

          {/* Cooking Tips */}
          {recipe.tips && (
            <section className="tip-callout">
              <div className="row mb-2" style={{ gap: 8, color: 'var(--sage)', fontWeight: 700 }}>
                <Lightbulb size={18} />
                <h3 style={{ fontSize: 18, color: 'var(--sage)' }}>Cooking Tips & Secrets</h3>
              </div>
              <p style={{ color: 'var(--ink)', lineHeight: 1.65 }}>{recipe.tips}</p>
            </section>
          )}

          {/* Family Recipe Story */}
          {recipe.story && (
            <section className="story-callout">
              <div className="row mb-2" style={{ gap: 8, color: '#8a6019' }}>
                <ScrollText size={18} />
                <h3 style={{ fontSize: 19, color: '#6b470c' }}>Family Recipe Story</h3>
              </div>
              <p style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontSize: 16, lineHeight: 1.7, color: 'var(--ink-secondary)' }}>
                “{recipe.story}”
              </p>
              {(recipe.story_author || recipe.story_occasion || recipe.origin_year) && (
                <div className="muted text-sm mt-2" style={{ fontWeight: 600 }}>
                  — {[recipe.story_author, recipe.story_occasion, recipe.origin_year].filter(Boolean).join(' · ')}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Original Handwritten Card & Converted Text Side Panel */}
        {shownImage && (
          <aside className="stack" style={{ position: 'sticky', top: 24 }}>
            <div className="card">
              <div className="between mb-2" style={{ flexWrap: 'wrap', gap: 6 }}>
                <h3 style={{ fontSize: 17 }}>Original Recipe Card</h3>
                {hasOriginal && hasProcessed && (
                  <div className="row no-print" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className={`tag-pill ${imageMode === 'original' ? 'active' : ''}`}
                      onClick={() => setImageMode('original')}
                    >
                      Original
                    </button>
                    <button
                      type="button"
                      className={`tag-pill ${imageMode === 'processed' ? 'active' : ''}`}
                      onClick={() => setImageMode('processed')}
                    >
                      Enhanced
                    </button>
                  </div>
                )}
              </div>

              <div
                style={{ position: 'relative', cursor: 'zoom-in', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)' }}
                onClick={() => setLightboxSrc(shownImage)}
              >
                <img
                  src={shownImage}
                  alt={`Handwritten card for ${recipe.title}`}
                  style={{ width: '100%', display: 'block' }}
                />
                <span
                  className="badge no-print"
                  style={{
                    position: 'absolute',
                    right: 10,
                    bottom: 10,
                    background: 'rgba(43,33,24,0.75)',
                    color: '#fff',
                  }}
                >
                  <ZoomIn size={12} /> Zoom
                </span>
              </div>

              {recipe.raw_ocr_text && (
                <div className="mt-3 no-print">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => setShowRawOcr((v) => !v)}
                  >
                    {showRawOcr ? 'Hide Raw Converted OCR Text' : 'Show Raw Converted OCR Text'}
                  </button>
                  {showRawOcr && (
                    <pre
                      style={{
                        marginTop: 8,
                        padding: 12,
                        borderRadius: 10,
                        background: 'var(--surface-muted)',
                        border: '1px solid var(--border)',
                        whiteSpace: 'pre-wrap',
                        fontSize: 12,
                        maxHeight: 260,
                        overflowY: 'auto',
                        fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                      }}
                    >
                      {recipe.raw_ocr_text}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {lightboxSrc && (
        <div className="modal-backdrop no-print" onClick={() => setLightboxSrc(null)}>
          <div className="modal-panel lightbox-panel" onClick={(e) => e.stopPropagation()}>
            <div className="between mb-2">
              <strong style={{ fontSize: 15 }}>{recipe.title} — Scanned Card</strong>
              <button className="icon-btn" onClick={() => setLightboxSrc(null)} aria-label="Close zoom view">
                <X size={16} />
              </button>
            </div>
            <img src={lightboxSrc} alt="Full size scanned recipe card" />
          </div>
        </div>
      )}

      {showShare && <ShareModal recipe={recipe} onClose={() => setShowShare(false)} />}

      {showDelete && (
        <ConfirmModal
          title="Delete this recipe?"
          description={`"${recipe.title}" along with its ingredients, instructions, stories, and active share links will be permanently removed.`}
          confirmLabel="Delete Recipe"
          danger
          busy={deleting}
          onConfirm={handleDelete}
          onCancel={() => setShowDelete(false)}
        />
      )}
    </div>
  );
}
