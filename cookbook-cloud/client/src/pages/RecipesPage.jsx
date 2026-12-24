import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, ScanLine, PenLine, Heart } from 'lucide-react';
import { api } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import RecipeCard from '../components/RecipeCard.jsx';

export default function RecipesPage({ favoritesOnlyMode = false }) {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [preferences, setPreferences] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(true);

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [ingredient, setIngredient] = useState(searchParams.get('ingredient') || '');
  const [tag, setTag] = useState(searchParams.get('tag') || '');
  const [maxTime, setMaxTime] = useState(searchParams.get('maxTime') || '');
  const [source, setSource] = useState(searchParams.get('source') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');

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
    const paramCat = searchParams.get('category');
    const paramQ = searchParams.get('q');
    if (paramCat !== null && paramCat !== category) setCategory(paramCat || 'all');
    if (paramQ !== null && paramQ !== q) setQ(paramQ);
  }, [searchParams]);

  const queryString = useMemo(() => {
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (category && category !== 'all') p.set('category', category);
    if (ingredient.trim()) p.set('ingredient', ingredient.trim());
    if (tag) p.set('tag', tag);
    if (maxTime) p.set('maxTime', maxTime);
    if (source) p.set('source', source);
    if (sort && sort !== 'newest') p.set('sort', sort);
    if (favoritesOnlyMode) p.set('favorites', '1');
    return p.toString();
  }, [q, category, ingredient, tag, maxTime, source, sort, favoritesOnlyMode]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/recipes${queryString ? `?${queryString}` : ''}`);
        if (active) setRecipes(res.recipes || []);
      } catch (err) {
        if (active) toast.error(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [queryString]);

  const clearFilters = () => {
    setQ('');
    setCategory('all');
    setIngredient('');
    setTag('');
    setMaxTime('');
    setSource('');
    setSort('newest');
    if (!favoritesOnlyMode) setSearchParams({});
  };

  const hasActiveFilters = Boolean(q || category !== 'all' || ingredient || tag || maxTime || source);

  const handleToggleFavorite = async (recipeId) => {
    try {
      const res = await api.post(`/api/recipes/${recipeId}/favorite`);
      setRecipes((prev) => {
        if (favoritesOnlyMode && !res.is_favorite) {
          return prev.filter((r) => r.id !== recipeId);
        }
        return prev.map((r) =>
          r.id === recipeId
            ? { ...r, is_favorite: res.is_favorite, favorite_count: res.favorite_count }
            : r
        );
      });
      toast.success(res.is_favorite ? 'Saved to favorites.' : 'Removed from favorites.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="row" style={{ gap: 10 }}>
            {favoritesOnlyMode && <Heart size={26} color="var(--accent)" fill="var(--accent-soft)" />}
            {favoritesOnlyMode ? 'Favorite Family Recipes' : 'All Family Recipes'}
          </h1>
          <p>
            {favoritesOnlyMode
              ? 'Your most-loved heirloom dishes saved for quick access.'
              : 'Search by recipe name, ingredients, tips, or family memories and narrow by category or cooking preference.'}
          </p>
        </div>
        <div className="row">
          <Link to="/upload" className="btn btn-secondary btn-sm">
            <ScanLine size={14} /> Scan Card
          </Link>
          <Link to="/recipes/new" className="btn btn-primary btn-sm">
            <PenLine size={14} /> Add Recipe
          </Link>
        </div>
      </div>

      <div className="card mb-3 stack">
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 230 }}>
            <Search
              size={16}
              color="var(--ink-muted)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="search"
              className="input"
              style={{ paddingLeft: 36 }}
              placeholder="Search titles, ingredients, stories, relatives…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search recipes by keyword"
            />
          </div>
          <select
            className="select"
            style={{ width: 'auto', minWidth: 165 }}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort recipes"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="updated">Recently Edited</option>
            <option value="title">Alphabetical (A–Z)</option>
            <option value="quickest">Quickest Total Time</option>
            <option value="favorites">Most Favorited</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowFilters((v) => !v)}
          >
            <SlidersHorizontal size={15} /> Filters
          </button>
          {hasActiveFilters && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
              <X size={14} /> Clear
            </button>
          )}
        </div>

        {showFilters && (
          <div className="stack" style={{ paddingTop: 8, borderTop: '1px solid var(--border)' }}>
            <div className="form-grid-4">
              <div className="field">
                <label htmlFor="flt-cat">Category</label>
                <select id="flt-cat" className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name} ({c.recipe_count})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="flt-ing">Contains Ingredient</label>
                <input
                  id="flt-ing"
                  className="input"
                  placeholder="e.g., cinnamon, garlic…"
                  value={ingredient}
                  onChange={(e) => setIngredient(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="flt-time">Max Total Time</label>
                <select id="flt-time" className="select" value={maxTime} onChange={(e) => setMaxTime(e.target.value)}>
                  <option value="">Any duration</option>
                  <option value="30">30 min or less</option>
                  <option value="45">45 min or less</option>
                  <option value="60">1 hour or less</option>
                  <option value="120">2 hours or less</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="flt-src">Source</label>
                <select id="flt-src" className="select" value={source} onChange={(e) => setSource(e.target.value)}>
                  <option value="">All Sources</option>
                  <option value="ocr">Scanned Handwritten (OCR)</option>
                  <option value="manual">Typed Manually</option>
                </select>
              </div>
            </div>

            <div>
              <div className="muted text-sm mb-2" style={{ fontWeight: 600 }}>Cooking Preferences</div>
              <div className="row-wrap" style={{ gap: 6 }}>
                <button
                  type="button"
                  className={`tag-pill ${tag === '' ? 'active' : ''}`}
                  onClick={() => setTag('')}
                >
                  All
                </button>
                {preferences.map((pref) => (
                  <button
                    key={pref}
                    type="button"
                    className={`tag-pill ${tag === pref ? 'active' : ''}`}
                    onClick={() => setTag((prev) => (prev === pref ? '' : pref))}
                  >
                    {pref}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="between mb-2">
        <span className="muted text-sm">
          {loading ? 'Searching cookbook…' : `Showing ${recipes.length} recipe${recipes.length === 1 ? '' : 's'}`}
        </span>
      </div>

      {loading ? (
        <div className="empty-state">
          <p className="muted">Loading recipes…</p>
        </div>
      ) : recipes.length === 0 ? (
        <div className="empty-state">
          <h3 style={{ fontSize: 20, marginBottom: 6 }}>No matching recipes found</h3>
          <p className="muted mb-3">
            {favoritesOnlyMode
              ? 'Tap the heart on any recipe card to build your favorites collection.'
              : 'Try loosening your search terms or clearing active filters.'}
          </p>
          {hasActiveFilters ? (
            <button className="btn btn-secondary" onClick={clearFilters}>Clear Filters</button>
          ) : (
            <Link to="/recipes/new" className="btn btn-primary">Add a Recipe</Link>
          )}
        </div>
      ) : (
        <div className="recipe-grid">
          {recipes.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} onToggleFavorite={handleToggleFavorite} />
          ))}
        </div>
      )}
    </div>
  );
}
