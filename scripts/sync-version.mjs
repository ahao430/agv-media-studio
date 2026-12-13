import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const pkgPath = path.join(rootDir, 'package.json');
const pluginJsonPath = path.join(rootDir, 'plugin', 'plugin.json');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
const version = String(pkg.version || '').trim();
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`Invalid 3-part SemVer in package.json: "${version}"`);
  process.exit(1);
}

const pluginJson = JSON.parse(fs.readFileSync(pluginJsonPath, 'utf-8'));
if (pluginJson.version !== version) {
  pluginJson.version = version;
  fs.writeFileSync(pluginJsonPath, JSON.stringify(pluginJson, null, 2) + '\n', 'utf-8');
  console.log(`Synced plugin/plugin.json version -> ${version}`);
}
