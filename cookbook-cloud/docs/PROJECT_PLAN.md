# CookbookCloud — Project Plan (Steps 1–25)

## 1. Project Purpose & Vision
**CookbookCloud** is a warm, private-first digital family cookbook designed to preserve handwritten recipe cards, kitchen wisdom, and family memories across generations. Instead of fragile index cards fading in a drawer, family members can snap or upload photos of handwritten recipes, enhance their legibility, run OCR to digitize the text, organize structured ingredients and steps, dynamically scale servings, attach personal stories, and share heirloom dishes with relatives.

## 2. Target Audience
- Home cooks and family archivists digitizing handwritten index cards, notebooks, and recipe binders.
- Multi-generational relatives collaborating around shared holiday and everyday meals.
- Anyone wanting fast search, category organization, dietary filtering, and print-ready heirloom recipe cards.

## 3. Core Architecture
| Layer | Technology | Rationale |
|---|---|---|
| Frontend | React 18 + Vite + React Router | Fast SPA, clean modular UI, responsive desktop & mobile layouts |
| Image Processing | HTML5 Canvas API | Client-side real-time grayscale, contrast, brightness, sharpen, deskew, rotation, and binarization with instant preview |
| OCR Engine | Tesseract.js (local/offline) + optional Cloud Vision hook | Free zero-key OCR out of the box, with an env-configured backend hook for higher-accuracy cloud OCR providers |
| Backend API | Node.js + Express 5 | Lightweight REST API, secure file uploads, RBAC enforcement |
| Database | SQLite via built-in `node:sqlite` (`DatabaseSync`) | Zero-dependency persistent relational storage with WAL mode and foreign keys |
| Authentication | `scrypt` password hashing + HMAC-SHA256 signed `HttpOnly` session cookies | Secure, stateless-friendly, industry-standard cryptography using Node built-ins |
| Testing | Node built-in test runner (`node:test`) | Fast unit tests (parser & scaler) and full API integration tests |
| Deployment | Docker, Docker Compose, health checks, backup CLI | Reproducible self-hosted or cloud deployment with persistent volumes |

## 4. 25-Step Traceability Matrix
| Step | Milestone | Implementation Location |
|---|---|---|
| 1 | Project Planning | `docs/PROJECT_PLAN.md` |
| 2 | Requirement Analysis | `docs/REQUIREMENTS.md` |
| 3 | User Registration | `server/src/routes/auth.js`, `client/src/pages/AuthPage.jsx` |
| 4 | User Login | `server/src/auth.js`, `server/src/routes/auth.js`, `client/src/pages/AuthPage.jsx` |
| 5 | User Profile | `server/src/routes/auth.js`, `client/src/pages/ProfilePage.jsx` |
| 6 | Dashboard Design | `client/src/pages/DashboardPage.jsx`, `client/src/components/Layout.jsx` |
| 7 | Recipe Upload | `server/src/routes/recipes.js` (Multer), `client/src/pages/UploadOcrPage.jsx` |
| 8 | Image Processing | `client/src/utils/imageProcessing.js`, `client/src/components/CompareSlider.jsx` |
| 9 | OCR Integration | `client/src/utils/ocrEngine.js`, `server/src/ocr.js` |
| 10 | Text Extraction | `server/src/parser.js`, `client/src/pages/UploadOcrPage.jsx` |
| 11 | Recipe Creation | `server/src/routes/recipes.js`, `client/src/pages/RecipeEditorPage.jsx` |
| 12 | Ingredient Management | Structured `ingredients` table + reorderable editor UI |
| 13 | Serving Size Management | `client/src/utils/recipeMath.js`, `client/src/pages/RecipeDetailPage.jsx` |
| 14 | Cooking Instructions | Structured `steps` table + interactive step checklist UI |
| 15 | Cooking Tips | `tips` column + dedicated editor & callout card |
| 16 | Family Recipe Stories | `story`, `story_author`, `story_occasion`, `origin_year` fields & spotlight |
| 17 | Recipe Categorization | `categories` + dietary/preference `tags` |
| 18 | Search Functionality | Backend full-text `LIKE` search across title, ingredients, instructions, tips, stories, author |
| 19 | Recipe Filtering | Multi-facet filtering (category, ingredient, dietary tags, max prep time, favorites, sort) |
| 20 | Recipe Viewing | Side-by-side original photo & digital text, zoom lightbox, print card |
| 21 | Recipe Editing | Authorized edit/delete endpoints + full editor + `updated_at` / `updated_by` audit |
| 22 | Recipe Sharing | `shares` table, revocable expiring public token links `/share/:token`, relative share log |
| 23 | Database Integration | `server/src/db.js` (relational SQLite schema with FKs, WAL, indices) |
| 24 | Testing and Validation | `server/tests/parser.test.js`, `server/tests/api.test.js`, live UI verification |
| 25 | Deployment and Maintenance | `Dockerfile`, `docker-compose.yml`, `server/scripts/backup-db.js`, `docs/DEPLOYMENT_AND_MAINTENANCE.md` |

## 5. Risks & Mitigations
- **Handwritten OCR accuracy varies by lighting and cursive style**: Mitigated via pre-OCR Canvas enhancement (auto-enhance preset, deskew, binarization, contrast/sharpen) and an interactive human-in-the-loop review editor before saving.
- **Data loss of irreplaceable family cards**: Mitigated by keeping both the original unprocessed image and the processed image, storing backups via `server/scripts/backup-db.js`, and Docker persistent volume mounts.
- **Unauthorized edits or leaked share links**: Mitigated by family-scoped authorization, role/owner checks on edits/deletes, cryptographic random share tokens, optional expiry dates, and one-click link revocation.
