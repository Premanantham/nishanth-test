import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPath, getUploadDir } from '../src/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKUPS_ROOT = path.resolve(__dirname, '../../backups');

const command = process.argv[2] || 'backup';
const targetArg = process.argv[3] || '';

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

if (command === 'backup') {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(BACKUPS_ROOT, `backup-${stamp}`);
  fs.mkdirSync(backupDir, { recursive: true });

  const dbPath = getDbPath();
  if (fs.existsSync(dbPath)) {
    fs.copyFileSync(dbPath, path.join(backupDir, 'cookbook.db'));
    for (const suffix of ['-wal', '-shm']) {
      if (fs.existsSync(dbPath + suffix)) {
        fs.copyFileSync(dbPath + suffix, path.join(backupDir, `cookbook.db${suffix}`));
      }
    }
  }

  const uploadDir = getUploadDir();
  if (fs.existsSync(uploadDir)) {
    copyDir(uploadDir, path.join(backupDir, 'uploads'));
  }

  fs.writeFileSync(
    path.join(backupDir, 'manifest.json'),
    JSON.stringify({ created_at: new Date().toISOString(), dbPath, uploadDir }, null, 2)
  );
  console.log(`Backup created successfully at: ${backupDir}`);
} else if (command === 'restore') {
  if (!targetArg) {
    console.error('Usage: node server/scripts/backup-db.js restore <backup-folder-path>');
    process.exit(1);
  }
  const sourceDir = path.resolve(targetArg);
  if (!fs.existsSync(sourceDir)) {
    console.error(`Backup folder not found: ${sourceDir}`);
    process.exit(1);
  }
  const dbPath = getDbPath();
  const srcDb = path.join(sourceDir, 'cookbook.db');
  if (fs.existsSync(srcDb)) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    fs.copyFileSync(srcDb, dbPath);
    for (const suffix of ['-wal', '-shm']) {
      const targetWal = dbPath + suffix;
      if (fs.existsSync(path.join(sourceDir, `cookbook.db${suffix}`))) {
        fs.copyFileSync(path.join(sourceDir, `cookbook.db${suffix}`), targetWal);
      } else if (fs.existsSync(targetWal)) {
        fs.unlinkSync(targetWal);
      }
    }
  }
  const srcUploads = path.join(sourceDir, 'uploads');
  if (fs.existsSync(srcUploads)) {
    copyDir(srcUploads, getUploadDir());
  }
  console.log(`Restored CookbookCloud data from: ${sourceDir}`);
} else {
  console.error(`Unknown command "${command}". Use "backup" or "restore".`);
  process.exit(1);
}
