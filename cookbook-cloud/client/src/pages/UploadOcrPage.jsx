import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  Wand2,
  RotateCcw,
  RotateCw,
  ScanLine,
  Sparkles,
  FileText,
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  Image as ImageIcon,
} from 'lucide-react';
import { api, assetUrl } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import CompareSlider from '../components/CompareSlider.jsx';
import {
  DEFAULT_IMAGE_SETTINGS,
  OCR_ENHANCE_PRESET,
  canvasToBlob,
  loadImageElement,
  renderProcessedCanvas,
} from '../utils/imageProcessing.js';
import { runLocalTesseractOcr } from '../utils/ocrEngine.js';

export default function UploadOcrPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const fileInputRef = useRef(null);
  const workCanvasRef = useRef(null);
  const loadedImgRef = useRef(null);

  const [step, setStep] = useState(1); // 1=Upload, 2=Process & OCR, 3=Review & Save
  const [dragging, setDragging] = useState(false);
  const [samples, setSamples] = useState([]);
  const [categories, setCategories] = useState([]);
  const [preferences, setPreferences] = useState([]);
  const [ocrStatusInfo, setOcrStatusInfo] = useState({ defaultEngine: 'tesseract.js', cloudConfigured: false });

  const [originalFile, setOriginalFile] = useState(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState('');
  const [processedPreviewUrl, setProcessedPreviewUrl] = useState('');
  const [settings, setSettings] = useState(DEFAULT_IMAGE_SETTINGS);

  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState({ status: '', progress: 0 });
  const [rawOcrText, setRawOcrText] = useState('');
  const [ocrConfidence, setOcrConfidence] = useState(null);
  const [ocrEngine, setOcrEngine] = useState('tesseract.js');

  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category_slug: 'dinner',
    servings: 4,
    prep_time_min: 15,
    cook_time_min: 20,
    difficulty: 'Medium',
    tags: ['Heirloom'],
    ingredients: [{ quantity_text: '', unit: '', name: '', notes: '' }],
    steps: [{ instruction: '', timer_minutes: '' }],
    tips: '',
    story: '',
    story_author: '',
    story_occasion: '',
    origin_year: '',
  });

  useEffect(() => {
    Promise.all([
      api.get('/api/recipes/meta/categories'),
      api.get('/api/recipes/meta/samples'),
      api.get('/api/ocr-status'),
    ])
      .then(([catRes, sampleRes, ocrRes]) => {
        setCategories(catRes.categories || []);
        setPreferences(catRes.preferences || []);
        setSamples(sampleRes.samples || []);
        setOcrStatusInfo(ocrRes);
      })
      .catch(() => {});
  }, []);

  // Re-render enhanced image whenever settings change
  useEffect(() => {
    if (!loadedImgRef.current || !workCanvasRef.current) return;
    renderProcessedCanvas(workCanvasRef.current, loadedImgRef.current, settings, 1400);
    setProcessedPreviewUrl(workCanvasRef.current.toDataURL('image/png'));
  }, [settings]);

  const loadSourceImage = async (srcUrl, fileObj = null) => {
    try {
      const img = await loadImageElement(srcUrl);
      loadedImgRef.current = img;
      setOriginalFile(fileObj);
      setOriginalPreviewUrl(srcUrl);
      setSettings(OCR_ENHANCE_PRESET);
      // Wait for canvas render on next tick
      setTimeout(() => {
        if (workCanvasRef.current && loadedImgRef.current) {
          renderProcessedCanvas(workCanvasRef.current, loadedImgRef.current, OCR_ENHANCE_PRESET, 1400);
          setProcessedPreviewUrl(workCanvasRef.current.toDataURL('image/png'));
        }
      }, 30);
      setRawOcrText('');
      setOcrConfidence(null);
      setStep(2);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleFileSelected = (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please upload a JPEG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image must be 10 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => loadSourceImage(String(reader.result), file);
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileSelected(file);
  };

  const applyExtractedFields = (parsed) => {
    setForm({
      title: parsed.title || '',
      description: parsed.description || '',
      category_slug: parsed.category_slug || 'dinner',
      servings: parsed.servings || 4,
      prep_time_min: parsed.prep_time_min || 0,
      cook_time_min: parsed.cook_time_min || 0,
      difficulty: 'Medium',
      tags: parsed.tags?.length ? parsed.tags : ['Heirloom'],
      ingredients:
        parsed.ingredients?.length > 0
          ? parsed.ingredients.map((i) => ({
              quantity_text: i.quantity_text || '',
              unit: i.unit || '',
              name: i.name || '',
              notes: i.notes || '',
            }))
          : [{ quantity_text: '', unit: '', name: '', notes: '' }],
      steps:
        parsed.steps?.length > 0
          ? parsed.steps.map((s) => ({
              instruction: s.instruction || '',
              timer_minutes: s.timer_minutes || '',
            }))
          : [{ instruction: '', timer_minutes: '' }],
      tips: parsed.tips || '',
      story: parsed.story || '',
      story_author: parsed.story_author || '',
      story_occasion: parsed.story_occasion || '',
      origin_year: parsed.origin_year || '',
    });
  };

  const handleRunOcr = async () => {
    if (!workCanvasRef.current) return;
    setOcrRunning(true);
    setOcrProgress({ status: 'Preparing enhanced image…', progress: 0.05 });
    try {
      const blob = await canvasToBlob(workCanvasRef.current, 'image/png');
      const result = await runLocalTesseractOcr(blob, setOcrProgress);
      setRawOcrText(result.text);
      setOcrConfidence(result.confidence);
      setOcrEngine(result.engine);

      if (result.text.trim()) {
        const parsedRes = await api.post('/api/recipes/parse-text', { text: result.text });
        applyExtractedFields(parsedRes.parsed);
        toast.success(`Text extracted (${result.confidence ?? '—'}% confidence)! Review details below.`);
      } else {
        toast.info('No readable text detected. Try adjusting Contrast/Threshold or type text manually.');
      }
      setStep(3);
    } catch (err) {
      toast.error(`OCR error: ${err.message}`);
    } finally {
      setOcrRunning(false);
    }
  };

  const handleReparseRawText = async () => {
    if (!rawOcrText.trim()) {
      toast.error('Paste or type OCR text first.');
      return;
    }
    try {
      const res = await api.post('/api/recipes/parse-text', { text: rawOcrText });
      applyExtractedFields(res.parsed);
      toast.success('Re-extracted recipe structure from text.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const uploadDataBlob = async (blob, filename) => {
    const fd = new FormData();
    fd.append('image', blob, filename);
    const res = await api.upload('/api/recipes/upload-image', fd);
    return res.url;
  };

  const handleSaveRecipe = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Please enter a recipe title.');
      return;
    }
    setSaving(true);
    try {
      let origPath = null;
      let procPath = null;

      // Upload original image (keep sample path directly if it's already a server sample)
      if (originalFile) {
        origPath = await uploadDataBlob(originalFile, originalFile.name || 'original.png');
      } else if (originalPreviewUrl.startsWith('/uploads/sample-') || originalPreviewUrl.startsWith('./uploads/sample-')) {
        origPath = originalPreviewUrl.replace(/^\.\//, '/');
      }

      // Upload enhanced processed image from canvas
      if (workCanvasRef.current) {
        const procBlob = await canvasToBlob(workCanvasRef.current, 'image/png');
        procPath = await uploadDataBlob(procBlob, 'enhanced-recipe.png');
      }

      const payload = {
        ...form,
        servings: Number(form.servings) || 4,
        prep_time_min: Number(form.prep_time_min) || 0,
        cook_time_min: Number(form.cook_time_min) || 0,
        original_image_path: origPath || procPath,
        processed_image_path: procPath || origPath,
        raw_ocr_text: rawOcrText,
        ocr_confidence: ocrConfidence,
        ocr_engine: ocrEngine,
        source_type: 'ocr',
      };

      const res = await api.post('/api/recipes', payload);
      toast.success('Handwritten recipe preserved in your cookbook!');
      navigate(`/recipes/${res.recipe.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleTag = (tag) => {
    setForm((prev) => ({
      ...prev,
      tags: prev.tags.includes(tag) ? prev.tags.filter((t) => t !== tag) : [...prev.tags, tag],
    }));
  };

  const updateIngredient = (idx, key, val) => {
    setForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((item, i) => (i === idx ? { ...item, [key]: val } : item)),
    }));
  };

  const updateStep = (idx, key, val) => {
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.map((item, i) => (i === idx ? { ...item, [key]: val } : item)),
    }));
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Scan & Digitize Handwritten Recipe</h1>
          <p>Upload a recipe card photo, enhance legibility, run OCR extraction, and verify every field before saving.</p>
        </div>
        {step > 1 && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setStep(1);
              setOriginalPreviewUrl('');
              setProcessedPreviewUrl('');
              loadedImgRef.current = null;
            }}
          >
            Start Over
          </button>
        )}
      </div>

      {/* Hidden processing canvas kept mounted so exports always work */}
      <canvas ref={workCanvasRef} style={{ display: 'none' }} aria-hidden="true" />

      <div className="studio-stepper" role="navigation" aria-label="Digitization steps">
        <span className={`step-pill ${step === 1 ? 'active' : step > 1 ? 'done' : ''}`}>
          {step > 1 ? <CheckCircle2 size={14} /> : '1.'} Upload Photo
        </span>
        <span className={`step-pill ${step === 2 ? 'active' : step > 2 ? 'done' : ''}`}>
          {step > 2 ? <CheckCircle2 size={14} /> : '2.'} Enhance & Run OCR
        </span>
        <span className={`step-pill ${step === 3 ? 'active' : ''}`}>
          3. Review Extracted Recipe
        </span>
      </div>

      {step === 1 && (
        <div className="stack">
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
            <UploadCloud size={42} color="var(--accent)" style={{ marginBottom: 10 }} />
            <h2 style={{ fontSize: 22, marginBottom: 6 }}>Drop your handwritten recipe photo here</h2>
            <p className="muted text-sm mb-3">
              Supports JPEG, PNG, or WebP up to 10 MB. Works great with phone snaps of index cards or notebooks.
            </p>
            <button type="button" className="btn btn-primary" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>
              <ImageIcon size={16} /> Choose Recipe Photo
            </button>
          </div>

          <div className="alert alert-info">
            <Sparkles size={16} />
            <span>
              OCR Engine: <strong>Tesseract.js (local, private, zero API key)</strong>
              {ocrStatusInfo.cloudConfigured ? ` · Cloud Vision ready (${ocrStatusInfo.cloudProvider})` : ''}
            </span>
          </div>

          {samples.length > 0 && (
            <div className="card">
              <h3 style={{ fontSize: 18, marginBottom: 6 }}>Or try a sample heirloom card</h3>
              <p className="muted text-sm mb-3">
                Load one of the pre-built aged index cards to test image enhancement, deskewing, and live OCR immediately.
              </p>
              <div className="recipe-grid">
                {samples.map((s) => (
                  <div key={s.id} className="card-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14 }}>
                    <img
                      src={assetUrl(s.url)}
                      alt={s.title}
                      style={{ width: '100%', height: 135, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }}
                    />
                    <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: 15.5 }}>{s.title}</div>
                    <p className="muted text-sm" style={{ flex: 1 }}>{s.note}</p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => loadSourceImage(assetUrl(s.url))}
                    >
                      <ScanLine size={14} /> Load & Process Card
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="studio-grid">
          <div className="card">
            <div className="between mb-2">
              <h3 style={{ fontSize: 18 }}>Original vs. Enhanced Preview</h3>
              <span className="muted text-sm">Drag slider to compare clarity</span>
            </div>
            {originalPreviewUrl && processedPreviewUrl ? (
              <CompareSlider
                beforeSrc={originalPreviewUrl}
                afterSrc={processedPreviewUrl}
                beforeLabel="Original Photo"
                afterLabel="Enhanced for OCR"
              />
            ) : (
              <p className="muted">Rendering preview…</p>
            )}

            {ocrRunning && (
              <div className="card-subtle mt-3">
                <div className="between mb-2">
                  <strong style={{ fontSize: 13.5 }}>{ocrProgress.status || 'Recognizing text…'}</strong>
                  <span className="font-mono text-sm">{Math.round((ocrProgress.progress || 0) * 100)}%</span>
                </div>
                <div className="progress-bar-track">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${Math.round((ocrProgress.progress || 0) * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="card stack">
            <div className="between">
              <h3 style={{ fontSize: 18 }}>Image Processing</h3>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSettings({ ...OCR_ENHANCE_PRESET, rotate: settings.rotate })}
                >
                  <Wand2 size={14} /> Auto-Enhance
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSettings(DEFAULT_IMAGE_SETTINGS)}
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSettings((s) => ({ ...s, rotate: (s.rotate + 270) % 360 }))}
              >
                <RotateCcw size={14} /> Rotate 90° L
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSettings((s) => ({ ...s, rotate: (s.rotate + 90) % 360 }))}
              >
                <RotateCw size={14} /> Rotate 90° R
              </button>
            </div>

            <div className="field">
              <label>Fine Deskew Angle: <span className="font-mono">{settings.deskew}°</span></label>
              <input
                type="range"
                min={-15}
                max={15}
                step={0.2}
                value={settings.deskew}
                onChange={(e) => setSettings((s) => ({ ...s, deskew: Number(e.target.value) }))}
              />
            </div>

            <div className="field">
              <label>Contrast: <span className="font-mono">{settings.contrast}%</span></label>
              <input
                type="range"
                min={60}
                max={220}
                value={settings.contrast}
                onChange={(e) => setSettings((s) => ({ ...s, contrast: Number(e.target.value) }))}
              />
            </div>

            <div className="field">
              <label>Brightness: <span className="font-mono">{settings.brightness}%</span></label>
              <input
                type="range"
                min={60}
                max={150}
                value={settings.brightness}
                onChange={(e) => setSettings((s) => ({ ...s, brightness: Number(e.target.value) }))}
              />
            </div>

            <div className="field">
              <label>Sharpness: <span className="font-mono">{settings.sharpen}%</span></label>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.sharpen}
                onChange={(e) => setSettings((s) => ({ ...s, sharpen: Number(e.target.value) }))}
              />
            </div>

            <div className="row" style={{ gap: 16 }}>
              <label className="row text-sm" style={{ cursor: 'pointer', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={settings.grayscale}
                  onChange={(e) => setSettings((s) => ({ ...s, grayscale: e.target.checked }))}
                />
                Grayscale
              </label>
              <label className="row text-sm" style={{ cursor: 'pointer', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={settings.threshold > 0}
                  onChange={(e) => setSettings((s) => ({ ...s, threshold: e.target.checked ? 148 : 0 }))}
                />
                High-Contrast B&amp;W
              </label>
            </div>

            {settings.threshold > 0 && (
              <div className="field">
                <label>Threshold Cutoff: <span className="font-mono">{settings.threshold}</span></label>
                <input
                  type="range"
                  min={70}
                  max={220}
                  value={settings.threshold}
                  onChange={(e) => setSettings((s) => ({ ...s, threshold: Number(e.target.value) }))}
                />
              </div>
            )}

            <button className="btn btn-primary btn-lg mt-1" onClick={handleRunOcr} disabled={ocrRunning}>
              <ScanLine size={17} /> {ocrRunning ? 'Running OCR…' : 'Run OCR & Extract Text'}
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setStep(3)}
              disabled={ocrRunning}
            >
              Skip OCR & enter details manually →
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="studio-grid">
          <form onSubmit={handleSaveRecipe} className="card stack">
            <div className="between">
              <h2 style={{ fontSize: 22 }}>Review & Save Digitized Recipe</h2>
              {ocrConfidence !== null && (
                <span className={`badge ${ocrConfidence >= 75 ? 'badge-sage' : 'badge-brass'}`}>
                  OCR Confidence: {ocrConfidence}%
                </span>
              )}
            </div>

            <div className="form-grid-2">
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label htmlFor="ocr-title">Recipe Title *</label>
                <input
                  id="ocr-title"
                  className="input"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Grandma's Apple Pie"
                />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label htmlFor="ocr-desc">Short Description</label>
                <input
                  id="ocr-desc"
                  className="input"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="A brief warm summary of this dish"
                />
              </div>
            </div>

            <div className="form-grid-4">
              <div className="field">
                <label>Category</label>
                <select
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
                <label>Servings</label>
                <input
                  type="number"
                  min={1}
                  className="input"
                  value={form.servings}
                  onChange={(e) => setForm({ ...form, servings: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Prep (min)</label>
                <input
                  type="number"
                  min={0}
                  className="input"
                  value={form.prep_time_min}
                  onChange={(e) => setForm({ ...form, prep_time_min: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Cook (min)</label>
                <input
                  type="number"
                  min={0}
                  className="input"
                  value={form.cook_time_min}
                  onChange={(e) => setForm({ ...form, cook_time_min: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label>Cooking Preferences & Tags</label>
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

            <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '4px 0' }} />

            <div className="between">
              <h3 style={{ fontSize: 17 }}>Ingredients ({form.ingredients.length})</h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setForm((p) => ({ ...p, ingredients: [...p.ingredients, { quantity_text: '', unit: '', name: '', notes: '' }] }))}
              >
                <Plus size={14} /> Add Row
              </button>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              {form.ingredients.map((ing, i) => (
                <div key={i} className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <input className="input" style={{ width: 78 }} placeholder="Qty" value={ing.quantity_text} onChange={(e) => updateIngredient(i, 'quantity_text', e.target.value)} />
                  <input className="input" style={{ width: 88 }} placeholder="Unit" value={ing.unit} onChange={(e) => updateIngredient(i, 'unit', e.target.value)} />
                  <input className="input" style={{ flex: 2, minWidth: 140 }} placeholder="Ingredient name" value={ing.name} onChange={(e) => updateIngredient(i, 'name', e.target.value)} />
                  <input className="input" style={{ flex: 1, minWidth: 110 }} placeholder="Notes" value={ing.notes} onChange={(e) => updateIngredient(i, 'notes', e.target.value)} />
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setForm((p) => ({ ...p, ingredients: p.ingredients.filter((_, idx) => idx !== i) }))}
                    aria-label="Remove ingredient"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="between mt-2">
              <h3 style={{ fontSize: 17 }}>Cooking Instructions ({form.steps.length})</h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setForm((p) => ({ ...p, steps: [...p.steps, { instruction: '', timer_minutes: '' }] }))}
              >
                <Plus size={14} /> Add Step
              </button>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              {form.steps.map((st, i) => (
                <div key={i} className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
                  <span className="step-num" style={{ marginTop: 4 }}>{i + 1}</span>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 58, flex: 1 }}
                    placeholder={`Step ${i + 1} instruction…`}
                    value={st.instruction}
                    onChange={(e) => updateStep(i, 'instruction', e.target.value)}
                  />
                  <input
                    className="input"
                    type="number"
                    min={0}
                    style={{ width: 72 }}
                    title="Optional timer (minutes)"
                    placeholder="Min"
                    value={st.timer_minutes}
                    onChange={(e) => updateStep(i, 'timer_minutes', e.target.value)}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setForm((p) => ({ ...p, steps: p.steps.filter((_, idx) => idx !== i) }))}
                    aria-label="Remove step"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <div className="field">
              <label htmlFor="ocr-tips">Cooking Tips</label>
              <textarea
                id="ocr-tips"
                className="textarea"
                placeholder="Tricks, substitutions, or special touches…"
                value={form.tips}
                onChange={(e) => setForm({ ...form, tips: e.target.value })}
              />
            </div>

            <div className="card-subtle stack">
              <h3 style={{ fontSize: 16 }}>Family Recipe Story</h3>
              <textarea
                className="textarea"
                placeholder="Preserve the memory behind this recipe…"
                value={form.story}
                onChange={(e) => setForm({ ...form, story: e.target.value })}
              />
              <div className="form-grid-3">
                <input className="input" placeholder="Who shared it?" value={form.story_author} onChange={(e) => setForm({ ...form, story_author: e.target.value })} />
                <input className="input" placeholder="Occasion (e.g., Holidays)" value={form.story_occasion} onChange={(e) => setForm({ ...form, story_occasion: e.target.value })} />
                <input className="input" placeholder="Origin year (e.g., 1978)" value={form.origin_year} onChange={(e) => setForm({ ...form, origin_year: e.target.value })} />
              </div>
            </div>

            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setStep(2)}>
                ← Back to Image Processing
              </button>
              <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                <Save size={16} /> {saving ? 'Saving Recipe…' : 'Save to Family Cookbook'}
              </button>
            </div>
          </form>

          <div className="stack">
            {processedPreviewUrl && (
              <div className="card">
                <div className="between mb-2">
                  <h3 style={{ fontSize: 16 }}>Enhanced Recipe Card</h3>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(2)}>Adjust</button>
                </div>
                <img
                  src={processedPreviewUrl}
                  alt="Enhanced recipe card"
                  style={{ width: '100%', borderRadius: 10, border: '1px solid var(--border)' }}
                />
              </div>
            )}

            <div className="card stack">
              <div className="between">
                <div className="row" style={{ gap: 6 }}>
                  <FileText size={16} color="var(--accent)" />
                  <h3 style={{ fontSize: 16 }}>Raw OCR Text</h3>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleReparseRawText}>
                  Re-extract Fields
                </button>
              </div>
              <p className="muted text-sm">
                Correct any misread handwritten words here and click <strong>Re-extract Fields</strong> to auto-fill the form again.
              </p>
              <textarea
                className="textarea"
                style={{ minHeight: 240, fontFamily: 'ui-monospace, SFMono-Regular, monospace', fontSize: 12.5 }}
                value={rawOcrText}
                onChange={(e) => setRawOcrText(e.target.value)}
                placeholder="OCR text appears here…"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
