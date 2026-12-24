# CookbookCloud (`nishanth-test`)

**Live Web App (GitHub Pages):** https://premanantham.github.io/nishanth-test/

A full-stack **Digital Family Cookbook** web application built across all **25 Steps for Application Development** — turning handwritten recipe cards into enhanced, OCR-digitized, scalable, story-filled heirloom recipes.

> **GitHub Pages mode** runs the complete interactive CookbookCloud web app (login/registration, dashboard, image enhancement canvas, live Tesseract.js OCR, smart text extraction, serving scaler, search/filters, editing, sharing, JSON export) directly in your browser using `localStorage`. Clone and run `npm start` for the full Node.js/Express + SQLite multi-user server.

---

## Run the Full Application (One Command)

Requires **Node.js ≥ 22.5** (uses built-in `node:sqlite`, no native compilation needed).

```bash
git clone https://github.com/Premanantham/nishanth-test.git
cd nishanth-test
npm start
```

`npm start` automatically installs dependencies, builds the React frontend (if not built yet), initializes & seeds the SQLite database with sample heirloom recipes + handwritten card images, and starts the full-stack app at:

- **Application:** `http://localhost:4000`
- **Health check:** `http://localhost:4000/api/health`

### Demo Accounts (Pre-Seeded)
| Role | Email | Password | Family Join Code |
|---|---|---|---|
| **Admin** | `elena@riverafamily.demo` | `Cookbook123!` | `RIVE-1978` |
| **Member** | `mateo@riverafamily.demo` | `Cookbook123!` | `RIVE-1978` |

---

## Deploy with Docker (One Command)

```bash
docker compose up -d --build
```

Also includes `render.yaml` and a root `Dockerfile` for direct deployment to **Render**, **Railway**, **Fly.io**, or any Docker host.

---

## Commands

```bash
npm start          # Auto-install, build frontend if needed, and serve full app on :4000
npm run setup      # Install server and client dependencies explicitly
npm run build      # Build React/Vite frontend into cookbook-cloud/client/dist
npm test           # Run all backend unit + API integration tests
npm run backup     # Snapshot SQLite DB and uploaded recipe card photos
npm run dev:server # Backend dev watch server (:4000)
npm run dev:client # Frontend Vite dev server (:5173, proxies /api & /uploads to :4000)
```

---

## Full 25-Step Feature Highlights
- **Accounts & Family Management:** Registration, `scrypt` password hashing, SQLite-backed `HttpOnly` sessions, join codes, profile editing, family directory, and full JSON cookbook export.
- **Dashboard:** Saved recipes, scanned card counts, category shelf, favorites, instant search, and Family Recipe Stories spotlight.
- **Upload & Image Processing Studio:** Drag-and-drop photo upload (plus 3 sample handwritten recipe cards), HTML5 Canvas auto-enhance, grayscale, contrast, brightness, sharpen, 90° rotation, fine deskew, high-contrast B&W threshold, and Before/After comparison slider.
- **OCR & Smart Text Extraction:** Built-in local `tesseract.js` OCR (zero API key required, offline-friendly) + editable raw text box + smart parser extracting titles, servings, prep/cook times, ingredients, steps, timers, tips, and stories (+ optional `VISION_API_URL` cloud hook).
- **Recipes, Scaling & Stories:** Manual creation/editing (owner/admin RBAC), reorderable ingredients & steps, dynamic fractional serving scaler (`½×`, `1×`, `2×`, `3×`), cooking tips, family memories, 9 categories, dietary/preference tags, and multi-facet search & filtering.
- **Viewing & Sharing:** Side-by-side original/enhanced handwritten card viewer with zoom lightbox, interactive cook-mode checklists, print-ready heirloom card stylesheet, Markdown export, and expiring revocable share links (`/share/:token`).
- **Database, Testing & Ops:** SQLite (`node:sqlite`, WAL, foreign keys), 9/9 automated tests (`node:test`), Docker health check, backup/restore CLI, and detailed docs in [`cookbook-cloud/docs/`](cookbook-cloud/docs/).

---

## Repository Structure
| Path | Description |
|---|---|
| `package.json`, `scripts/start.mjs` | Root launcher that runs the full CookbookCloud application in one command |
| `Dockerfile`, `docker-compose.yml`, `render.yaml` | Container & cloud deployment configs at the repository root |
| `cookbook-cloud/` | Complete React + Vite frontend (`client/`), Express + SQLite backend (`server/`), tests, and 25-step documentation (`docs/`) |
| `prem-demo/` | Common-Template Flutter scaffolding & `commit-progression-changelog-builder` skill |
| `.agents/skills.json` | Antigravity skill manifest pointing to `prem-demo/setup/.agents/skills` |
