import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, Heart, ScanLine, Users, BookOpen } from 'lucide-react';
import { formatMinutes } from '../utils/recipeMath.js';
import { assetUrl } from '../api.js';

export default function RecipeCard({ recipe, onToggleFavorite }) {
  const imageSrc = assetUrl(recipe.processed_image_path || recipe.original_image_path);

  return (
    <article className="recipe-card">
      <Link to={`/recipes/${recipe.id}`} className="recipe-card-media" aria-label={`View ${recipe.title}`}>
        {imageSrc ? (
          <img src={imageSrc} alt={`Recipe card for ${recipe.title}`} />
        ) : (
          <div
            className="recipe-card-placeholder"
            style={{
              backgroundColor: `${recipe.category_color || '#B84A32'}18`,
            }}
          >
            <div className="row" style={{ gap: 6, color: recipe.category_color || '#B84A32', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
              <BookOpen size={14} />
              <span>{recipe.category_name || recipe.category_slug}</span>
            </div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 18, fontWeight: 700, color: 'var(--ink)', lineHeight: 1.2 }}>
              {recipe.title}
            </div>
            {recipe.origin_year && (
              <div className="muted text-sm mt-1">Family Recipe · {recipe.origin_year}</div>
            )}
          </div>
        )}
        <div className="recipe-card-overlay">
          <div className="row" style={{ gap: 6 }}>
            <span
              className="badge"
              style={{
                background: 'rgba(255, 253, 249, 0.94)',
                color: recipe.category_color || '#B84A32',
                border: '1px solid rgba(43,33,24,0.08)',
              }}
            >
              {recipe.category_name || recipe.category_slug}
            </span>
            {recipe.source_type === 'ocr' && (
              <span className="badge badge-sage" style={{ background: 'rgba(230,238,232,0.95)' }} title="Digitized from handwritten photo">
                <ScanLine size={11} /> OCR
              </span>
            )}
          </div>
          {onToggleFavorite && (
            <button
              type="button"
              className={`icon-btn ${recipe.is_favorite ? 'fav-active' : ''}`}
              aria-label={recipe.is_favorite ? 'Remove from favorites' : 'Save to favorites'}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleFavorite(recipe.id);
              }}
            >
              <Heart size={16} fill={recipe.is_favorite ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </Link>

      <div className="recipe-card-body">
        <Link to={`/recipes/${recipe.id}`} className="recipe-card-title">
          {recipe.title}
        </Link>
        {recipe.description && <p className="recipe-card-desc">{recipe.description}</p>}

        {recipe.tags?.length > 0 && (
          <div className="row-wrap" style={{ gap: 5 }}>
            {recipe.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="badge badge-warm" style={{ fontSize: 11 }}>
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="recipe-card-meta">
          <span className="row" style={{ gap: 4 }}>
            <Clock size={13} />
            {formatMinutes(recipe.total_time_min)}
          </span>
          <span className="row" style={{ gap: 4 }}>
            <Users size={13} />
            Serves {recipe.servings}
          </span>
          {recipe.origin_year && (
            <span className="badge badge-brass" style={{ marginLeft: 'auto', fontSize: 11 }}>
              Est. {recipe.origin_year}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
