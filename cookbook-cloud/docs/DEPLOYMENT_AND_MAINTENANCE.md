# CookbookCloud — Deployment & Long-Term Maintenance Guide (Step 25)

## 1. Local Production Build
```powershell
cd "c:\Users\Administrator\Desktop\demo app\cookbook-cloud"
npm run install:all
npm run build
npm test
npm start
```
The Express server serves both the REST API (`/api/*`), uploaded recipe images (`/uploads/*`), and the compiled React SPA from `client/dist` on `http://localhost:4000`.

## 2. Docker Deployment (Recommended for Cloud / NAS / Home Server)
```bash
docker compose up -d --build
```
- Persistent SQLite database stored in Docker volume `cookbook_data` (`/app/data/cookbook.db`)
- Persistent original & processed handwritten card photos stored in `cookbook_uploads` (`/app/uploads`)
- Built-in container health check polls `GET /api/health` every 30 seconds

## 3. Environment Variables
Copy `.env.example` to `.env` and adjust:
- `PORT` — HTTP server port (default `4000`)
- `SESSION_SECRET` — Long random secret for production deployments
- `COOKIE_SECURE` — Set `true` when serving over HTTPS behind a reverse proxy (Caddy, Nginx, Cloudflare Tunnel, Railway, Render, Fly.io)
- `CLIENT_ORIGIN` — Comma-separated allowed origins when frontend and backend run on separate hosts
- `VISION_API_URL` / `VISION_API_KEY` — Optional external OCR endpoint (defaults to local built-in Tesseract.js)
- `SEED_DEMO_DATA` — Set `false` for a blank family cookbook on fresh deployment

## 4. Backup & Restore Strategy (Preserving Family Heirlooms)
Because CookbookCloud preserves irreplaceable family photos and stories, schedule automated backups:
```bash
# Snapshot SQLite DB (including WAL/SHM) + all uploaded images into backups/backup-<timestamp>/
npm run backup

# Restore from a snapshot folder
npm run restore -- backups/backup-2026-12-23T00-00-00-000Z
```
Additionally, any family member can download a portable full-family archive directly from **Profile & Family → Export Family Cookbook (.json)**.

## 5. Routine Maintenance Checklist
- **Weekly**: Run `npm run backup` and mirror `backups/` to off-site cloud storage or an external drive.
- **Monthly**: Check `GET /api/health`, review active share links in **Shared Links**, and revoke expired/unused links.
- **Quarterly**: Run `npm test` after dependency upgrades (`npm outdated`).
- **Annually**: Regenerate family join code if new relatives are no longer onboarding, and verify restore drills into a temporary folder.

## 6. Cloud Hosting Suggestions
- **Render / Railway / Fly.io**: Deploy using the included `Dockerfile` and mount persistent volumes at `/app/data` and `/app/uploads`.
- **Self-hosted (Raspberry Pi / NAS / VPS)**: Use `docker-compose.yml` behind Caddy for automatic HTTPS certificates.
