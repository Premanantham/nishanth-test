# CookbookCloud APK Folder

This folder holds the generated Android APK built from the CookbookCloud web app via Capacitor in GitHub Actions (`.github/workflows/build-android-apk.yml`).

- **Expected output:** `apk/cookbook-cloud-1.0.0.apk` (installable debug-signed Android APK bundling the full offline CookbookCloud app + sample handwritten recipe cards).
- **Workflow downloads:** Even if repository workflow permissions are set to read-only (blocking auto-commit into `apk/`), you can always download `cookbook-cloud-1.0.0.apk` from **GitHub → Actions → Build Android APK → Artifacts**.
- **Local build requirement:** Building locally requires Node.js ≥ 22, Java 17 (JDK), and the Android SDK (`ANDROID_HOME`).
