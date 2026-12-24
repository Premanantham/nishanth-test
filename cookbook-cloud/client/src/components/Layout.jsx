import React, { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  ScanLine,
  PenLine,
  Heart,
  Share2,
  UserRound,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        <path d="M12 7c-1.5 0-2.5 1-2.5 2.2 0 .9.5 1.7 1.3 2.1v2.2h2.4v-2.2c.8-.4 1.3-1.2 1.3-2.1C14.5 8 13.5 7 12 7z" />
      </svg>
    </span>
  );
}

export function initialsOf(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'CC';
}

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/auth');
  };

  const closeNav = () => setOpen(false);

  return (
    <div className="app-shell">
      <header className="mobile-topbar no-print">
        <Link to="/" className="row" style={{ textDecoration: 'none', color: 'inherit' }}>
          <BrandMark />
          <span className="brand-title">CookbookCloud</span>
        </Link>
        <button className="icon-btn" onClick={() => setOpen((v) => !v)} aria-label="Toggle navigation menu">
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </header>

      {open && <div className="sidebar-backdrop no-print" onClick={closeNav} />}

      <aside className={`sidebar no-print ${open ? 'open' : ''}`}>
        <Link to="/" className="brand-row" onClick={closeNav}>
          <BrandMark />
          <div>
            <div className="brand-title">CookbookCloud</div>
            <div className="brand-sub">{user?.family?.name || 'Family Cookbook'}</div>
          </div>
        </Link>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <div className="nav-section-label">Kitchen</div>
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeNav}>
            <LayoutDashboard size={18} /> Dashboard
          </NavLink>
          <NavLink to="/recipes" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeNav}>
            <BookOpen size={18} /> All Recipes
          </NavLink>
          <NavLink to="/favorites" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeNav}>
            <Heart size={18} /> Favorites
          </NavLink>

          <div className="nav-section-label">Preserve & Add</div>
          <NavLink to="/upload" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeNav}>
            <ScanLine size={18} /> Upload & Scan OCR
          </NavLink>
          <NavLink to="/recipes/new" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeNav}>
            <PenLine size={18} /> Create Recipe
          </NavLink>

          <div className="nav-section-label">Family</div>
          <NavLink to="/shares" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeNav}>
            <Share2 size={18} /> Shared Links
          </NavLink>
          <NavLink to="/profile" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeNav}>
            <UserRound size={18} /> Profile & Family
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <Link to="/profile" className="family-chip" onClick={closeNav} style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="avatar-circle" style={{ background: user?.avatar_color || '#B84A32' }}>
              {initialsOf(user?.name)}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.name}
              </div>
              <div className="muted" style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.family_role_title || user?.role}
              </div>
            </div>
          </Link>
          <button className="btn btn-ghost btn-sm" onClick={handleLogout} style={{ justifyContent: 'flex-start' }}>
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </aside>

      <main className="main-content">{children}</main>
    </div>
  );
}
