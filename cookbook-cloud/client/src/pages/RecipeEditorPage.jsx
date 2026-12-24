import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, ArrowUp, ArrowDown, Save, ImagePlus, ArrowLeft } from 'lucide-react';
import { api, assetUrl } from '../api.js';
import { useToast } from '../components/Toast.jsx';

export default function RecipeEditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [preferences, setPreferences] = useState([]);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    category_slug: 'dinner',
    servings: 4,
    prep_time_min: 15,
    cook_time_min: 30,
    difficulty: 'Medium',
    tags: [],
    tips: '',
    story: '',
    story_author: '',
    story_occasion: '',
    origin_year: '',
    original_image_path: null,
    processed_image_path: null,
    ingredients: [{ quantity_text: '', unit: '', name: '', notes: '' }],
    steps: [{ instruction: '', timer_minutes: '' }],
  });

  useEffect(() => {
    api
      .get('/api/recipes/meta/categories')
      .then((res) => {
        setCategories(res.categories || []);
        setPreferences(res.preferences || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEditing) return;
    api
      .get(`/api/recipes/${id}`)
      .then((res) => {
        const r = res.recipe;
        if (!r.can_edit) {
          setError('Only the recipe creator or a family admin can edit this recipe.');
        }
        setForm({
          title: r.title || '',
          description: r.description || '',
          category_slug: r.category_slug || 'dinner',
          servings: r.servings || 4,
          prep_time_min: r.prep_time_min || 0,
          cook_time_min: r.cook_time_min || 0,
          difficulty: r.difficulty || 'Medium',
          tags: r.tags || [],
          tips: r.tips || '',
          story: r.story || '',
          story_author: r.story_author || '',
          story_occasion: r.story_occasion || '',
          origin_year: r.origin_year || '',
          original_image_path: r.original_image_path || null,
          processed_image_path: r.processed_image_path || null,
          ingredients:
            r.ingredients?.length > 0
              ? r.ingredients.map((i) => ({
                  quantity_text: i.quantity_text || (i.quantity != null ? String(i.quantity) : ''),
                  unit: i.unit || '',
                  name: i.name || '',
                  notes: i.notes || '',
                }))
              : [{ quantity_text: '', unit: '', name: '', notes: '' }],
          steps:
            r.steps?.length > 0
              ? r.steps.map((s) => ({
                  instruction: s.instruction || '',
                  timer_minutes: s.timer_minutes ?? '',
                }))
              : [{ instruction: '', timer_minutes: '' }],
        });
      })
      .catch((err) => {
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [id, isEditing]);

  const handlePhotoUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api.upload('/api/recipes/upload-image', fd);
      setForm((prev) => ({
        ...prev,
        original_image_path: res.url,
        processed_image_path: res.url,
      }));
      toast.success('Photo attached!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const toggleTag = (tag) => {
    setForm((prev) => ({
      ...prev,
      tags: prev.tags.includes(tag) ? prev.tags.filter((t) => t !== tag) : [...prev.tags, tag],
    }));
  };

  const moveItem = (field, index, delta) => {
    setForm((prev) => {
      const arr = [...prev[field]];
      const target = index + delta;
      if (target < 0 || target >= arr.length) return prev;
      [arr[index], arr[target]] = [arr[target], arr[index]];
      return { ...prev, [field]: arr };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Please enter a recipe title.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        servings: Number(form.servings) || 4,
        prep_time_min: Number(form.prep_time_min) || 0,
        cook_time_min: Number(form.cook_time_min) || 0,
        source_type: isEditing ? undefined : 'manual',
      };
      const res = isEditing
        ? await api.put(`/api/recipes/${id}`, payload)
        : await api.post('/api/recipes', payload);
      toast.success(isEditing ? 'Recipe updated!' : 'Recipe added to your cookbook!');
      navigate(`/recipes/${res.recipe.id}`);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="empty-state">
        <p className="muted">Loading recipe editor…</p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to={isEditing ? `/recipes/${id}` : '/recipes'} className="row text-sm muted mb-2" style={{ display: 'inline-flex' }}>
            <ArrowLeft size={14} /> Back
          </Link>
          <h1>{isEditing ? 'Edit Family Recipe' : 'Add a New Recipe'}</h1>
          <p>Organize ingredients, step-by-step instructions, cooking tips, and the story behind the dish.</p>
        </div>
      </div>

      {error && <div className="alert alert-error mb-3">{error}</div>}

      <form onSubmit={handleSubmit} className="stack" style={{ maxWidth: 920 }}>
        <div className="card stack">
          <h2 style={{ fontSize: 19 }}>Basics & Categorization</h2>
          <div className="field">
            <label htmlFor="ed-title">Recipe Title *</label>
            <input
              id="ed-title"
              className="input"
              required
              placeholder="e.g., Sunday Pot Roast"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="ed-desc">Description</label>
            <textarea
              id="ed-desc"
              className="textarea"
              style={{ minHeight: 70 }}
              placeholder="What makes this dish special?"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="form-grid-4">
            <div className="field">
              <label htmlFor="ed-cat">Category</label>
              <select
                id="ed-cat"
                className="select"
                value={form.category_slug}
                onChange={(e) => setForm({ ...form, category_slug: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ed-serv">Servings</label>
              <input
                id="ed-serv"
                type="number"
                min={0.5}
                step="0.5"
                className="input"
                value={form.servings}
                onChange={(e) => setForm({ ...form, servings: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ed-prep">Prep Time (min)</label>
              <input
                id="ed-prep"
                type="number"
                min={0}
                className="input"
                value={form.prep_time_min}
                onChange={(e) => setForm({ ...form, prep_time_min: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ed-cook">Cook Time (min)</label>
              <input
                id="ed-cook"
                type="number"
                min={0}
                className="input"
                value={form.cook_time_min}
                onChange={(e) => setForm({ ...form, cook_time_min: e.target.value })}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="ed-diff">Difficulty</label>
              <select
                id="ed-diff"
                className="select"
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Heirloom">Heirloom (Project Recipe)</option>
              </select>
            </div>
            <div className="field">
              <label>Optional Dish or Card Photo</label>
              <div className="row">
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <ImagePlus size={14} /> {uploading ? 'Uploading…' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                  />
                </label>
                {form.original_image_path && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setForm((p) => ({ ...p, original_image_path: null, processed_image_path: null }))}
                  >
                    Remove photo
                  </button>
                )}
              </div>
            </div>
          </div>

          {form.original_image_path && (
            <img
              src={assetUrl(form.processed_image_path || form.original_image_path)}
              alt="Attached recipe preview"
              style={{ maxWidth: 280, borderRadius: 10, border: '1px solid var(--border)' }}
            />
          )}

          <div className="field">
            <label>Dietary & Cooking Preferences</label>
            <div className="row-wrap">
              {preferences.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`tag-pill ${form.tags.includes(tag) ? 'active' : ''}`}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card stack">
          <div className="between">
            <div>
              <h2 style={{ fontSize: 19 }}>Ingredients</h2>
              <p className="muted text-sm">Use numbers or fractions (like <code>1 1/2</code> or <code>¾</code>) so serving size scaling works automatically.</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                setForm((p) => ({
                  ...p,
                  ingredients: [...p.ingredients, { quantity_text: '', unit: '', name: '', notes: '' }],
                }))
              }
            >
              <Plus size={14} /> Add Ingredient
            </button>
          </div>

          <div className="stack" style={{ gap: 8 }}>
            {form.ingredients.map((ing, i) => (
              <div key={i} className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <input
                  className="input"
                  style={{ width: 82 }}
                  placeholder="Qty"
                  value={ing.quantity_text}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      ingredients: p.ingredients.map((row, idx) =>
                        idx === i ? { ...row, quantity_text: e.target.value } : row
                      ),
                    }))
                  }
                />
                <input
                  className="input"
                  style={{ width: 92 }}
                  placeholder="Unit"
                  value={ing.unit}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      ingredients: p.ingredients.map((row, idx) =>
                        idx === i ? { ...row, unit: e.target.value } : row
                      ),
                    }))
                  }
                />
                <input
                  className="input"
                  style={{ flex: 2, minWidth: 160 }}
                  placeholder="Ingredient name"
                  value={ing.name}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      ingredients: p.ingredients.map((row, idx) =>
                        idx === i ? { ...row, name: e.target.value } : row
                      ),
                    }))
                  }
                />
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 120 }}
                  placeholder="Prep note"
                  value={ing.notes}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      ingredients: p.ingredients.map((row, idx) =>
                        idx === i ? { ...row, notes: e.target.value } : row
                      ),
                    }))
                  }
                />
                <button type="button" className="icon-btn" onClick={() => moveItem('ingredients', i, -1)} disabled={i === 0} title="Move up">
                  <ArrowUp size={13} />
                </button>
                <button type="button" className="icon-btn" onClick={() => moveItem('ingredients', i, 1)} disabled={i === form.ingredients.length - 1} title="Move down">
                  <ArrowDown size={13} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setForm((p) => ({ ...p, ingredients: p.ingredients.filter((_, idx) => idx !== i) }))}
                  title="Remove ingredient"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="card stack">
          <div className="between">
            <h2 style={{ fontSize: 19 }}>Cooking Instructions</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                setForm((p) => ({ ...p, steps: [...p.steps, { instruction: '', timer_minutes: '' }] }))
              }
            >
              <Plus size={14} /> Add Step
            </button>
          </div>
          <div className="stack" style={{ gap: 10 }}>
            {form.steps.map((st, i) => (
              <div key={i} className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
                <span className="step-num" style={{ marginTop: 4 }}>{i + 1}</span>
                <textarea
                  className="textarea"
                  style={{ minHeight: 62, flex: 1 }}
                  placeholder={`Describe step ${i + 1}…`}
                  value={st.instruction}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      steps: p.steps.map((row, idx) =>
                        idx === i ? { ...row, instruction: e.target.value } : row
                      ),
                    }))
                  }
                />
                <input
                  type="number"
                  min={0}
                  className="input"
                  style={{ width: 78 }}
                  placeholder="Min"
                  title="Optional timer in minutes"
                  value={st.timer_minutes}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      steps: p.steps.map((row, idx) =>
                        idx === i ? { ...row, timer_minutes: e.target.value } : row
                      ),
                    }))
                  }
                />
                <div className="stack" style={{ gap: 4 }}>
                  <button type="button" className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => moveItem('steps', i, -1)} disabled={i === 0} title="Move up">
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={() => setForm((p) => ({ ...p, steps: p.steps.filter((_, idx) => idx !== i) }))}
                    title="Remove step"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card stack">
          <h2 style={{ fontSize: 19 }}>Cooking Tips & Family Story</h2>
          <div className="field">
            <label htmlFor="ed-tips">Cooking Tips, Tricks & Substitutions</label>
            <textarea
              id="ed-tips"
              className="textarea"
              placeholder="e.g., Always chill the dough 20 minutes before rolling so the crust stays flaky."
              value={form.tips}
              onChange={(e) => setForm({ ...form, tips: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="ed-story">Family Recipe Story</label>
            <textarea
              id="ed-story"
              className="textarea"
              style={{ minHeight: 110 }}
              placeholder="Record the memories, occasions, or people connected to this recipe…"
              value={form.story}
              onChange={(e) => setForm({ ...form, story: e.target.value })}
            />
          </div>
          <div className="form-grid-3">
            <div className="field">
              <label htmlFor="ed-story-author">Original Contributor</label>
              <input
                id="ed-story-author"
                className="input"
                placeholder="e.g., Abuela Carmen"
                value={form.story_author}
                onChange={(e) => setForm({ ...form, story_author: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ed-occasion">Occasion</label>
              <input
                id="ed-occasion"
                className="input"
                placeholder="e.g., Christmas Eve"
                value={form.story_occasion}
                onChange={(e) => setForm({ ...form, story_occasion: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ed-year">Origin Year</label>
              <input
                id="ed-year"
                className="input"
                placeholder="e.g., 1978"
                value={form.origin_year}
                onChange={(e) => setForm({ ...form, origin_year: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
          <Link to={isEditing ? `/recipes/${id}` : '/recipes'} className="btn btn-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            <Save size={16} /> {saving ? 'Saving…' : isEditing ? 'Save Changes' : 'Create Recipe'}
          </button>
        </div>
      </form>
    </div>
  );
}
