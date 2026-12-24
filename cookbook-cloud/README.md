# CookbookCloud — Digital Family Cookbook

A full-stack family recipe preservation platform built across all **25 Steps for Application Development** — turning handwritten index cards into enhanced, OCR-digitized, scalable, story-filled heirloom recipes.

## Features (All 25 Steps)
- **Planning & Specs (Steps 1–2):** [PROJECT_PLAN.md](docs/PROJECT_PLAN.md), [REQUIREMENTS.md](docs/REQUIREMENTS.md)
- **Accounts, Auth & Family Directory (Steps 3–5):** Registration, `scrypt` password hashing, `HttpOnly` session cookies, profile management, family motto/origin, join codes, and member directory
- **Warm Heirloom Dashboard (Step 6):** Saved recipes, scanned card counts, family stories spotlight, category shelf, and instant search
- **Upload & Image Processing Studio (Steps 7–8):** Drag-and-drop photo upload, Canvas auto-enhance preset, grayscale, contrast, brightness, sharpen, 90° rotate, fine deskew angle, high-contrast B&W threshold, and interactive Before/After comparison slider
- **OCR & Smart Text Extraction (Steps 9–10):** Built-in local `tesseract.js` OCR (offline-friendly, zero API key) + editable raw text box + smart parser extracting titles, servings, prep/cook times, ingredients, steps, timers, tips, and stories (+ optional `VISION_API_URL` cloud hook)
- **Authoring & Knowledge Preservation (Steps 11–17):** Manual creation, structured reorderable ingredients & steps, dynamic fractional serving scaler (`½×`, `1×`, `2×`, `3×`), cooking tips, family recipe stories with contributor/occasion/year, categories, and dietary preference tags
- **Discovery, Viewing, Editing & Sharing (Steps 18–22):** Multi-facet search & filtering, side-by-side original/enhanced card viewer with zoom lightbox, interactive cook-mode checklists, print-ready heirloom stylesheet, Markdown export, owner/admin RBAC editing, and revocable expiring share links (`/share/:token`)
- **Database, Testing & Deployment (Steps 23–25):** Persistent SQLite (`node:sqlite` with WAL & FKs), automated unit & integration tests (`node:test`), `Dockerfile`, `docker-compose.yml`, `/api/health`, backup/restore CLI, and [DEPLOYMENT_AND_MAINTENANCE.md](docs/DEPLOYMENT_AND_MAINTENANCE.md)

## Quick Start
```powershell
cd cookbook-cloud
npm run install:all
npm test
```

Run backend & frontend in two terminals during development:
```powershell
npm run dev:server   # http://localhost:4000
npm run dev:client   # http://localhost:5173
```

Or build once and serve everything from Express:
```powershell
npm run build
npm start            # http://localhost:4000
```

## Demo Accounts (Pre-Seeded)
- **Admin:** `elena@riverafamily.demo` / `Cookbook123!`
- **Member:** `mateo@riverafamily.demo` / `Cookbook123!`
- **Family Join Code:** `RIVE-1978`

The demo family includes 8 heirloom recipes across categories and sample aged recipe cards to test image processing and live OCR right away.
