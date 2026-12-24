import { existsSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const serverDir = path.join(rootDir, 'cookbook-cloud', 'server');
const clientDir = path.join(rootDir, 'cookbook-cloud', 'client');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function runStep(label, args, cwd) {
  console.log(`\n[CookbookCloud] ${label}...`);
  const res =
    process.platform === 'win32'
      ? spawnSync(`${npmCmd} ${args.join(' ')}`, { cwd, stdio: 'inherit', shell: true })
      : spawnSync(npmCmd, args, { cwd, stdio: 'inherit' });
  if (res.status !== 0) {
    process.exit(res.status || 1);
  }
}

if (!existsSync(path.join(serverDir, 'node_modules'))) {
  runStep('Installing backend dependencies', ['install'], serverDir);
}

if (!existsSync(path.join(clientDir, 'node_modules'))) {
  runStep('Installing frontend dependencies', ['install'], clientDir);
}

if (!existsSync(path.join(clientDir, 'dist', 'index.html'))) {
  runStep('Building React frontend', ['run', 'build'], clientDir);
}

console.log('\n[CookbookCloud] Starting full-stack application...');
const child = spawn(process.execPath, [path.join(serverDir, 'src', 'index.js')], {
  cwd: serverDir,
  stdio: 'inherit',
  env: { ...process.env },
});

const forwardSignal = (sig) => {
  if (!child.killed) child.kill(sig);
};
process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));
child.on('exit', (code) => process.exit(code ?? 0));
