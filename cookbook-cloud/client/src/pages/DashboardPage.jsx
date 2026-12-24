import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ScanLine,
  PenLine,
  Search,
  Heart,
  Share2,
  ScrollText,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import RecipeCard from '../components/RecipeCard.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const loadDashboard = async () => {
    try {
      const res = await api.get('/api/recipes/meta/dashboard');
      setData(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/recipes?q=${encodeURIComponent(q)}` : '/recipes');
  };

  const handleToggleFavorite = async (recipeId) => {
    try {
      const res = await api.post(`/api/recipes/${recipeId}/favorite`);
      setData((prev) => {
        if (!prev) return prev;
        const patch = (list) =>
          list.map((r) =>
            r.id === recipeId
              ? { ...r, is_favorite: res.is_favorite, favorite_count: res.favorite_count }
              : r
          );
        return {
          ...prev,
          recent: patch(prev.recent),
          favorites: patch(prev.favorites),
          stories: patch(prev.stories),
        };
      });
      toast.success(res.is_favorite ? 'Saved to favorites.' : 'Removed from favorites.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const firstName = user?.name?.split(' ')[0] || 'Chef';

  if (loading) {
    return (
      <div className="empty-state">
        <p className="muted">Opening your family cookbook…</p>
      </div>
    );
  }

  const stats = data?.stats || {};
  const categories = data?.categories || [];
  const recent = data?.recent || [];
  const stories = data?.stories || [];

  return (
    <div>
      <section className="hero-banner">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="hero-eyebrow">
            <Sparkles size={13} /> {user?.family?.name || 'Family Cookbook'}
          </div>
          <h1 className="hero-title">Welcome back, {firstName}.</h1>
          <p className="hero-sub">
            {user?.family?.motto ||
              'Scan handwritten cards, refine family ingredients, and keep every treasured kitchen story within reach.'}
          </p>

          <form onSubmit={handleSearchSubmit} className="hero-search">
            <Search size={17} color="var(--ink-muted)" />
            <input
              type="search"
              placeholder="Search recipes, ingredients, stories, or relatives…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search recipes"
            />
            <button className="btn btn-primary btn-sm" type="submit">
              Search
            </button>
          </form>

          <div className="hero-actions">
            <Link to="/upload" className="btn btn-primary">
              <ScanLine size={16} /> Scan Handwritten Card
            </Link>
            <Link to="/recipes/new" className="btn btn-secondary">
              <PenLine size={16} /> Add Recipe Manually
            </Link>
          </div>
        </div>

        <div className="hero-decor" aria-hidden="true">
          <div className="heirloom-mini-card">
            <div style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--accent)', fontWeight: 700, marginBottom: 6 }}>
              From the archive
            </div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 16, fontWeight: 700, color: 'var(--ink)', lineHeight: 1.25 }}>
              Abuela’s Cinnamon Pancakes
            </div>
            <div className="muted mt-1" style={{ fontSize: 11.5, fontStyle: 'italic' }}>
              “Rest the batter 10 min for tall golden cakes.”
            </div>
            <div className="mt-2">
              <span className="badge badge-brass" style={{ fontSize: 10.5 }}>Est. 1978</span>
            </div>
          </div>
        </div>
      </section>

      <section className="stat-grid" aria-label="Cookbook summary metrics">
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <BookOpen size={21} />
          </div>
          <div>
            <div className="stat-value">{stats.total_recipes || 0}</div>
            <div className="stat-label">Saved Recipes</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--sage-soft)', color: 'var(--sage)' }}>
            <ScanLine size={21} />
          </div>
          <div>
            <div className="stat-value">{stats.scanned_recipes || 0}</div>
            <div className="stat-label">Scanned Cards</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--brass-soft)', color: 'var(--brass)' }}>
            <ScrollText size={21} />
          </div>
          <div>
            <div className="stat-value">{stats.stories_count || 0}</div>
            <div className="stat-label">Family Stories</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#f2e8ec', color: '#8f475e' }}>
            <Share2 size={21} />
          </div>
          <div>
            <div className="stat-value">{stats.active_shares_count || 0}</div>
            <div className="stat-label">Active Shares</div>
          </div>
        </div>
      </section>

      <section className="mb-4">
        <div className="section-head">
          <h2>Browse by Category</h2>
          <Link to="/recipes" className="row text-sm" style={{ fontWeight: 600 }}>
            View all recipes <ArrowRight size={14} />
          </Link>
        </div>
        <div className="category-grid">
          {categories.map((cat) => (
            <Link key={cat.slug} to={`/recipes?category=${cat.slug}`} className="category-tile">
              <div className="between">
                <span className="category-dot" style={{ background: cat.color }} />
                <span className="badge badge-warm" style={{ fontSize: 11 }}>{cat.recipe_count}</span>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: 15.5 }}>{cat.name}</div>
                <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{cat.description}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mb-4">
        <div className="section-head">
          <h2>Recent Uploads & Kitchen Additions</h2>
          <div className="row" style={{ gap: 10 }}>
            <Link to="/favorites" className="btn btn-ghost btn-sm">
              <Heart size={14} /> Favorites ({stats.favorites_count || 0})
            </Link>
            <Link to="/recipes" className="btn btn-secondary btn-sm">
              Explore All
            </Link>
          </div>
        </div>
        {recent.length === 0 ? (
          <div className="empty-state">
            <h3 style={{ fontSize: 20, marginBottom: 6 }}>No recipes in this kitchen yet</h3>
            <p className="muted mb-3">Scan your first handwritten index card or type in a family favorite.</p>
            <div className="row" style={{ justifyContent: 'center' }}>
              <Link to="/upload" className="btn btn-primary">Scan Recipe Photo</Link>
              <Link to="/recipes/new" className="btn btn-secondary">Write Recipe</Link>
            </div>
          </div>
        ) : (
          <div className="recipe-grid">
            {recent.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} onToggleFavorite={handleToggleFavorite} />
            ))}
          </div>
        )}
      </section>

      {stories.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Family Recipe Stories</h2>
            <span className="muted text-sm">Memories attached to your dishes</span>
          </div>
          <div className="story-strip">
            {stories.map((item) => (
              <Link key={item.id} to={`/recipes/${item.id}`} className="story-card">
                <div className="between">
                  <span className="badge badge-brass">{item.origin_year || 'Heirloom'}</span>
                  <span className="muted" style={{ fontSize: 12 }}>{item.story_occasion || item.category_name}</span>
                </div>
                <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: 17 }}>
                  {item.title}
                </div>
                <p className="story-quote">“{item.story}”</p>
                <div className="muted text-sm" style={{ marginTop: 'auto' }}>
                  — {item.story_author || item.author_name}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
