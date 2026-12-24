import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ScanLine, HeartHandshake, Sparkles, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { BrandMark } from '../components/Layout.jsx';

const AVATAR_COLORS = ['#B84A32', '#3E5C49', '#B8863B', '#7A3E52', '#3F6C70', '#6E5239'];

export default function AuthPage() {
  const { login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [familyMode, setFamilyMode] = useState('create');
  const [familyName, setFamilyName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [familyRoleTitle, setFamilyRoleTitle] = useState('');
  const [avatarColor, setAvatarColor] = useState('#B84A32');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
        toast.success('Welcome back to CookbookCloud!');
      } else {
        await register({
          name,
          email,
          password,
          family_name: familyMode === 'create' ? familyName : '',
          join_code: familyMode === 'join' ? joinCode : '',
          family_role_title: familyRoleTitle || 'Family Cook',
          avatar_color: avatarColor,
        });
        toast.success('Your family cookbook account is ready!');
      }
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Cookbook123!');
    setError('');
  };

  return (
    <div className="auth-page">
      <section className="auth-showcase">
        <div>
          <div className="row" style={{ gap: 12, marginBottom: 36 }}>
            <BrandMark />
            <div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 22, fontWeight: 700, color: '#fffaf2' }}>
                CookbookCloud
              </div>
              <div style={{ fontSize: 12.5, color: 'rgba(250,244,235,0.72)' }}>
                Digital Family Cookbook
              </div>
            </div>
          </div>

          <h1>
            Every handwritten recipe card, preserved for the next generation.
          </h1>
          <p>
            Turn faded index cards and scribbled kitchen margins into a searchable, scalable, story-filled family archive that stays close to home.
          </p>

          <div className="auth-feature-list">
            <div className="auth-feature">
              <ScanLine size={20} color="#F2B880" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 600, color: '#fffaf2' }}>Photo Enhancement & Real OCR</div>
                <div style={{ fontSize: 13, color: 'rgba(250,244,235,0.75)' }}>
                  Sharpen, deskew, boost contrast, and convert handwritten cards into editable ingredients and steps.
                </div>
              </div>
            </div>
            <div className="auth-feature">
              <BookOpen size={20} color="#F2B880" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 600, color: '#fffaf2' }}>Smart Scaling & Kitchen Stories</div>
                <div style={{ fontSize: 13, color: 'rgba(250,244,235,0.75)' }}>
                  Resize servings with fractional math, keep cooking tips handy, and cherish who made it first.
                </div>
              </div>
            </div>
            <div className="auth-feature">
              <HeartHandshake size={20} color="#F2B880" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 600, color: '#fffaf2' }}>Private Family Sharing</div>
                <div style={{ fontSize: 13, color: 'rgba(250,244,235,0.75)' }}>
                  Generate revocable read-only links for relatives or print heirloom cards straight from the browser.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: 13, color: 'rgba(250,244,235,0.65)', marginTop: 32 }}>
          “The Rivera Family Kitchen” demo cookbook comes pre-loaded with 8 heirloom dishes & scannable cards.
        </div>
      </section>

      <section className="auth-form-pane">
        <div className="auth-card">
          <div className="tab-switch" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={mode === 'login' ? 'active' : ''}
              onClick={() => { setMode('login'); setError(''); }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={mode === 'register' ? 'active' : ''}
              onClick={() => { setMode('register'); setError(''); }}
            >
              Create Account
            </button>
          </div>

          <h2 style={{ fontSize: 24, marginBottom: 4 }}>
            {mode === 'login' ? 'Welcome back to the kitchen' : 'Join or start a family cookbook'}
          </h2>
          <p className="muted text-sm mb-3">
            {mode === 'login'
              ? 'Sign in with your family member account to access recipes.'
              : 'Create your account to archive handwritten recipes and family memories.'}
          </p>

          {error && <div className="alert alert-error mb-3">{error}</div>}

          <form onSubmit={handleSubmit} className="stack">
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-name">Full Name</label>
                <input
                  id="auth-name"
                  className="input"
                  required
                  placeholder="e.g., Clara Rivera"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Email Address</label>
              <input
                id="auth-email"
                type="email"
                className="input"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                className="input"
                required
                minLength={mode === 'register' ? 8 : 1}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {mode === 'register' && (
              <>
                <div className="field">
                  <label htmlFor="auth-role-title">Family Role (optional)</label>
                  <input
                    id="auth-role-title"
                    className="input"
                    placeholder="e.g., Grandma, Recipe Keeper, Baker"
                    value={familyRoleTitle}
                    onChange={(e) => setFamilyRoleTitle(e.target.value)}
                  />
                </div>

                <div className="card-subtle" style={{ padding: 14 }}>
                  <div className="row-wrap mb-2" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className={`tag-pill ${familyMode === 'create' ? 'active' : ''}`}
                      onClick={() => setFamilyMode('create')}
                    >
                      Start New Family
                    </button>
                    <button
                      type="button"
                      className={`tag-pill ${familyMode === 'join' ? 'active' : ''}`}
                      onClick={() => setFamilyMode('join')}
                    >
                      Have a Join Code
                    </button>
                  </div>
                  {familyMode === 'create' ? (
                    <div className="field">
                      <label htmlFor="auth-fam-name">Family Cookbook Name</label>
                      <input
                        id="auth-fam-name"
                        className="input"
                        placeholder="e.g., The Garcia Family Table"
                        value={familyName}
                        onChange={(e) => setFamilyName(e.target.value)}
                      />
                    </div>
                  ) : (
                    <div className="field">
                      <label htmlFor="auth-join-code">Family Join Code</label>
                      <input
                        id="auth-join-code"
                        className="input"
                        placeholder="e.g., RIVE-1978"
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value)}
                      />
                      <span className="field-hint">Demo family code: <strong>RIVE-1978</strong></span>
                    </div>
                  )}
                </div>

                <div className="field">
                  <label>Avatar Accent</label>
                  <div className="row" style={{ gap: 8 }}>
                    {AVATAR_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAvatarColor(c)}
                        aria-label={`Select color ${c}`}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          background: c,
                          border: avatarColor === c ? '3px solid var(--ink)' : '2px solid #fff',
                          boxShadow: '0 0 0 1px var(--border-strong)',
                          cursor: 'pointer',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            <button className="btn btn-primary btn-lg mt-1" type="submit" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create My Account'}
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="card-subtle mt-3" style={{ padding: 13 }}>
            <div className="row" style={{ gap: 6, marginBottom: 8, fontWeight: 600, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              <Sparkles size={14} color="var(--brass)" /> Quick Demo Access
            </div>
            <div className="row-wrap" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemo('elena@riverafamily.demo')}
              >
                Elena (Admin)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemo('mateo@riverafamily.demo')}
              >
                Mateo (Member)
              </button>
            </div>
            <div className="muted mt-1" style={{ fontSize: 11.5 }}>
              Password: <code>Cookbook123!</code> — pre-seeded with 8 heirloom recipes & sample scans.
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
