# CookbookCloud — Requirement Analysis

## 1. Functional Requirements

### Authentication & Family Management (Steps 3–5)
- **FR-01 Registration**: Users register with full name, email (case-insensitive unique), password (min 8 chars), optional family name (to start a new family cookbook), or join code (to join an existing family cookbook).
- **FR-02 Login & Session**: Secure login using `scrypt`-salted password hashes and constant-time verification (`timingSafeEqual`). Sessions persist via signed `HttpOnly`, `SameSite=Lax` cookies.
- **FR-03 Profile & Family Directory**: Users can edit their display name, role title (e.g., "Grandma / Family Archivist"), bio, favorite cuisine, change their password, update family cookbook name/motto/origin, view the family join code, and browse fellow family members.

### Dashboard (Step 6)
- **FR-04 Overview Dashboard**: Displays family cookbook greeting, key metrics (saved recipes, scanned handwritten cards, family stories, active shares), quick search, category cards with recipe counts, recent uploads/recipes, favorites preview, and a Family Recipe Stories spotlight.

### Upload, Image Processing, OCR & Text Extraction (Steps 7–10)
- **FR-05 Photo Upload**: Drag-and-drop or file/camera upload supporting JPEG, PNG, and WebP (max 10 MB), plus built-in sample handwritten recipe cards for quick testing.
- **FR-06 Image Enhancement**: Interactive HTML5 Canvas processing with grayscale, auto-enhance preset, brightness, contrast, sharpness, binarization threshold, 90° rotate, and fine deskew angle (-15° to +15°), paired with an Original vs. Enhanced comparison slider. Both original and processed images are preserved.
- **FR-07 OCR Conversion**: Client-side Tesseract.js OCR with live progress updates and confidence reporting, plus an optional server-side Vision API hook controlled by environment variables.
- **FR-08 Structured Extraction**: Rule-based smart parser splits OCR text into title, servings, prep/cook times, category guess, dietary tags, ingredients (quantity, unit, name, notes), step-by-step instructions, cooking tips, and family story notes. Users can edit raw text and re-run extraction before saving.

### Recipe Authoring & Knowledge Preservation (Steps 11–17)
- **FR-09 Manual Creation**: Full recipe creation form for recipes entered directly without a photo (or with an optional photo attachment).
- **FR-10 Structured Ingredients**: Add, edit, reorder, and delete ingredients with numeric/fractional quantity, unit, item name, and preparation notes.
- **FR-11 Serving Size Scaling**: Adjust servings up/down or via multiplier chips (`½×`, `1×`, `2×`, `3×`) with clean fraction formatting (`½`, `¼`, `⅓`, `1½`, etc.).
- **FR-12 Cooking Instructions**: Ordered step-by-step cooking instructions with optional step timers and interactive cook-mode checkboxes.
- **FR-13 Cooking Tips**: Dedicated space for tricks, substitutions, make-ahead notes, and secret touches.
- **FR-14 Family Recipe Stories**: Preserve memory text, original contributor/storyteller, occasion (e.g., "Christmas Eve"), and year/origin.
- **FR-15 Categorization & Tags**: Standard categories (Breakfast, Lunch, Dinner, Desserts, Appetizers, Soups & Stews, Baking, Drinks, Holidays & Traditions) plus dietary/cooking preference tags (Vegetarian, Vegan, Gluten-Free, Dairy-Free, Quick Meal, One-Pot, Kid-Friendly, Heirloom, Spicy, Make-Ahead).

### Discovery, Viewing, Editing & Sharing (Steps 18–22)
- **FR-16 Search**: Full-text search across recipe title, description, ingredients, instructions, tips, family stories, tags, and contributor names.
- **FR-17 Multi-facet Filtering**: Filter by category, specific ingredient keyword, cooking preference tag, max total time, favorites-only, and sort order (newest, oldest, alphabetical, quickest, most popular/favorited).
- **FR-18 Recipe Viewing**: Complete view featuring side-by-side original/processed handwritten image (with zoom lightbox) alongside formatted digital recipe, interactive serving scaler, checklists, cooking tips, family story card, and print-friendly stylesheet.
- **FR-19 Authorized Editing & Deletion**: Recipe creators and family admins can edit or delete recipes; `updated_at` and `updated_by` are tracked.
- **FR-20 Sharing**: Generate unique cryptographic read-only share links (`/share/:token`) for relatives with optional recipient name, personal note, and expiration window. Track active links, revoke anytime, and export recipe cards as Markdown or JSON.

### Data, Quality & Operations (Steps 23–25)
- **FR-21 Persistent Storage**: SQLite relational database with foreign keys, WAL mode, indexed lookups, and safe parameterized queries.
- **FR-22 Testing**: Automated unit tests for text extraction & serving scaling, plus API integration tests covering registration, login, authorization, CRUD, search, filtering, uploads, and share link lifecycle.
- **FR-23 Deployment & Backup**: Containerized setup (`Dockerfile`, `docker-compose.yml`), `/api/health` readiness endpoint, and automated backup/restore script for both the SQLite database and uploaded photos.

## 2. Non-Functional Requirements
- **Security**: `scrypt` password hashing, signed `HttpOnly` cookies, MIME + size validation on uploads, path traversal guards on file serving, parameterized SQL statements, CSRF-safe SameSite cookies, and strict family-scoped access control.
- **Accessibility & Responsiveness**: High-contrast warm palette (`>= 4.5:1` for body text), semantic HTML labels, keyboard-friendly modals, mobile bottom/drawer navigation, and print media styling.
- **Data Integrity**: Original uploaded photos are never overwritten by image enhancement filters; deleting a recipe cascades its ingredients, steps, favorites, and shares and cleans up orphaned files.
- **Performance**: Indexed queries, WAL mode, lazy Tesseract worker initialization so initial dashboard load stays snappy.

## 3. User Roles
- **Admin** (family creator or promoted member): Manages family info, views join code, edits or deletes any family recipe, manages all shares.
- **Member**: Uploads, creates, views, favorites, searches, and shares family recipes; edits or deletes recipes they created.
