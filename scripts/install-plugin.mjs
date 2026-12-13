import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const targetDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'wechat-studio');

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, dstPath);
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

const serverBundle = path.join(rootDir, 'dist', 'server', 'index.mjs');
const uiBundle = path.join(rootDir, 'dist', 'ui', 'index.html');
if (!fs.existsSync(serverBundle) || !fs.existsSync(uiBundle)) {
  console.error('Build artifacts missing. Run `npm run build` first.');
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));

fs.mkdirSync(targetDir, { recursive: true });
copyDir(path.join(rootDir, 'plugin'), targetDir);
copyDir(path.join(rootDir, 'dist'), path.join(targetDir, 'dist'));

console.log(`Installed Media Studio plugin v${pkg.version} to: ${targetDir}`);
