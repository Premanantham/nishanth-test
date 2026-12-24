import React, { useEffect, useState } from 'react';
import { Copy, RefreshCw, Download, KeyRound, Users, Save } from 'lucide-react';
import { api, IS_STATIC_DEMO } from '../api.js';
import { buildStaticExportData } from '../utils/demoBackend.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { initialsOf } from '../components/Layout.jsx';

const AVATAR_COLORS = ['#B84A32', '#3E5C49', '#B8863B', '#7A3E52', '#3F6C70', '#6E5239'];

export default function ProfilePage() {
  const { user, setUser, refreshUser } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState({
    name: user?.name || '',
    family_role_title: user?.family_role_title || '',
    bio: user?.bio || '',
    favorite_cuisine: user?.favorite_cuisine || '',
    avatar_color: user?.avatar_color || '#B84A32',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [familyData, setFamilyData] = useState({ family: null, members: [] });
  const [familyForm, setFamilyForm] = useState({ name: '', motto: '', origin: '' });
  const [savingFamily, setSavingFamily] = useState(false);

  const [pwdForm, setPwdForm] = useState({ current_password: '', new_password: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  const loadFamily = async () => {
    try {
      const res = await api.get('/api/auth/family');
      setFamilyData(res);
      if (res.family) {
        setFamilyForm({
          name: res.family.name || '',
          motto: res.family.motto || '',
          origin: res.family.origin || '',
        });
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  useEffect(() => {
    loadFamily();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put('/api/auth/profile', profile);
      setUser(res.user);
      toast.success('Profile updated!');
      loadFamily();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveFamily = async (e) => {
    e.preventDefault();
    setSavingFamily(true);
    try {
      const res = await api.put('/api/auth/family', familyForm);
      setFamilyData((prev) => ({ ...prev, family: res.family }));
      await refreshUser();
      toast.success('Family cookbook details saved!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingFamily(false);
    }
  };

  const handleRegenerateCode = async () => {
    try {
      const res = await api.post('/api/auth/family/regenerate-code');
      setFamilyData((prev) => ({
        ...prev,
        family: prev.family ? { ...prev.family, join_code: res.join_code } : prev.family,
      }));
      toast.success('Generated new family join code.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCopyCode = async () => {
    const code = familyData.family?.join_code;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Copied join code: ${code}`);
    } catch {
      toast.info(code);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await api.put('/api/auth/password', pwdForm);
      setPwdForm({ current_password: '', new_password: '' });
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPwd(false);
    }
  };

  const isAdmin = user?.role === 'admin';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Profile & Family Cookbook</h1>
          <p>Manage your personal kitchen profile, family heritage details, member invites, and full cookbook backup.</p>
        </div>
        {IS_STATIC_DEMO ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              const payload = buildStaticExportData();
              const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'cookbook-cloud-export.json';
              a.click();
              URL.revokeObjectURL(url);
              toast.success('Exported family cookbook JSON.');
            }}
          >
            <Download size={14} /> Export Family Cookbook (.json)
          </button>
        ) : (
          <a href="/api/export-cookbook" className="btn btn-secondary btn-sm">
            <Download size={14} /> Export Family Cookbook (.json)
          </a>
        )}
      </div>

      <div className="detail-layout">
        <div className="stack">
          <form onSubmit={handleSaveProfile} className="card stack">
            <div className="row" style={{ gap: 14 }}>
              <div className="avatar-circle lg" style={{ background: profile.avatar_color }}>
                {initialsOf(profile.name || user?.name)}
              </div>
              <div>
                <h2 style={{ fontSize: 21 }}>{user?.name}</h2>
                <div className="muted text-sm">{user?.email} · <span className="badge badge-warm">{user?.role}</span></div>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="pf-name">Full Name</label>
                <input id="pf-name" className="input" required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="pf-role">Family Role Title</label>
                <input id="pf-role" className="input" placeholder="e.g., Family Archivist" value={profile.family_role_title} onChange={(e) => setProfile({ ...profile, family_role_title: e.target.value })} />
              </div>
            </div>

            <div className="field">
              <label htmlFor="pf-cuisine">Favorite Cuisine / Specialty</label>
              <input id="pf-cuisine" className="input" placeholder="e.g., Baking & Sunday Stews" value={profile.favorite_cuisine} onChange={(e) => setProfile({ ...profile, favorite_cuisine: e.target.value })} />
            </div>

            <div className="field">
              <label htmlFor="pf-bio">Short Kitchen Bio</label>
              <textarea id="pf-bio" className="textarea" value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} />
            </div>

            <div className="field">
              <label>Avatar Color</label>
              <div className="row" style={{ gap: 8 }}>
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setProfile({ ...profile, avatar_color: c })}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: c,
                      border: profile.avatar_color === c ? '3px solid var(--ink)' : '2px solid #fff',
                      boxShadow: '0 0 0 1px var(--border-strong)',
                      cursor: 'pointer',
                    }}
                    aria-label={`Set avatar color ${c}`}
                  />
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                <Save size={15} /> {savingProfile ? 'Saving…' : 'Save Profile'}
              </button>
            </div>
          </form>

          <form onSubmit={handlePasswordChange} className="card stack">
            <div className="row" style={{ gap: 8 }}>
              <KeyRound size={18} color="var(--accent)" />
              <h2 style={{ fontSize: 19 }}>Change Password</h2>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="pwd-cur">Current Password</label>
                <input id="pwd-cur" type="password" className="input" required value={pwdForm.current_password} onChange={(e) => setPwdForm({ ...pwdForm, current_password: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="pwd-new">New Password (8+ chars)</label>
                <input id="pwd-new" type="password" className="input" required minLength={8} value={pwdForm.new_password} onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-secondary" disabled={savingPwd}>
                {savingPwd ? 'Updating…' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>

        <div className="stack">
          <div className="card stack">
            <div className="row" style={{ gap: 8 }}>
              <Users size={18} color="var(--sage)" />
              <h2 style={{ fontSize: 19 }}>Family Cookbook Info</h2>
            </div>

            {isAdmin ? (
              <form onSubmit={handleSaveFamily} className="stack">
                <div className="field">
                  <label htmlFor="fam-name">Cookbook Name</label>
                  <input id="fam-name" className="input" required value={familyForm.name} onChange={(e) => setFamilyForm({ ...familyForm, name: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="fam-origin">Roots / Origin</label>
                  <input id="fam-origin" className="input" placeholder="e.g., Oaxaca & Santa Fe — est. 1978" value={familyForm.origin} onChange={(e) => setFamilyForm({ ...familyForm, origin: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="fam-motto">Family Motto</label>
                  <textarea id="fam-motto" className="textarea" style={{ minHeight: 70 }} value={familyForm.motto} onChange={(e) => setFamilyForm({ ...familyForm, motto: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-sage btn-sm" style={{ alignSelf: 'flex-end' }} disabled={savingFamily}>
                  {savingFamily ? 'Saving…' : 'Save Family Details'}
                </button>
              </form>
            ) : (
              <div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: 18, fontWeight: 700 }}>{familyData.family?.name}</div>
                {familyData.family?.origin && <div className="muted text-sm mt-1">{familyData.family.origin}</div>}
                {familyData.family?.motto && <p className="text-sm mt-2" style={{ fontStyle: 'italic' }}>“{familyData.family.motto}”</p>}
              </div>
            )}

            {isAdmin && familyData.family?.join_code && (
              <div className="card-subtle">
                <div className="text-sm" style={{ fontWeight: 600, marginBottom: 4 }}>Family Member Join Code</div>
                <p className="muted text-sm mb-2">Share this code with relatives so they can register and join this cookbook.</p>
                <div className="between">
                  <code style={{ fontSize: 18, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--accent)' }}>
                    {familyData.family.join_code}
                  </code>
                  <div className="row" style={{ gap: 6 }}>
                    <button type="button" className="icon-btn" title="Copy code" onClick={handleCopyCode}><Copy size={14} /></button>
                    <button type="button" className="icon-btn" title="Regenerate code" onClick={handleRegenerateCode}><RefreshCw size={14} /></button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="card stack">
            <h3 style={{ fontSize: 17 }}>Family Members ({familyData.members.length})</h3>
            <div className="stack" style={{ gap: 10 }}>
              {familyData.members.map((m) => (
                <div key={m.id} className="row" style={{ padding: 10, borderRadius: 10, background: 'var(--surface-muted)', border: '1px solid var(--border)' }}>
                  <div className="avatar-circle sm" style={{ background: m.avatar_color || '#B84A32' }}>
                    {initialsOf(m.name)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <strong style={{ fontSize: 13.5 }}>{m.name}</strong>
                      <span className="badge badge-warm" style={{ fontSize: 10.5 }}>{m.role}</span>
                    </div>
                    <div className="muted" style={{ fontSize: 12 }}>{m.family_role_title}</div>
                  </div>
                  <span className="badge badge-sage" style={{ fontSize: 11 }}>
                    {m.recipe_count} recipe{m.recipe_count === 1 ? '' : 's'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
