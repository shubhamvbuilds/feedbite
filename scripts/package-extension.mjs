// Zip the Chrome extension for upload to the Chrome Web Store.
// Usage: npm run package:extension  ->  release/feedbite-extension-<version>.zip

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const extensionDir = path.join(root, 'extension');
const releaseDir = path.join(root, 'release');

const manifest = JSON.parse(readFileSync(path.join(extensionDir, 'manifest.json'), 'utf8'));
const zipPath = path.join(releaseDir, `feedbite-extension-${manifest.version}.zip`);

// Every file the manifest and popup load must exist before we ship.
const required = new Set([
  manifest.action.default_popup,
  ...Object.values(manifest.icons),
  ...Object.values(manifest.action.default_icon),
  ...manifest.content_scripts.flatMap((script) => [...(script.js || []), ...(script.css || [])])
]);
const missing = [...required].filter((file) => !existsSync(path.join(extensionDir, file)));
if (missing.length) {
  console.error(`Missing files referenced by manifest.json: ${missing.join(', ')}`);
  process.exit(1);
}

mkdirSync(releaseDir, { recursive: true });
rmSync(zipPath, { force: true });

// -r recurse, -X drop extra file attributes; source-only files are excluded.
execFileSync(
  'zip',
  ['-r', '-X', zipPath, '.', '-x', '*.DS_Store', 'icons/original_icon.jpg'],
  { cwd: extensionDir, stdio: 'inherit' }
);

console.log(`\nPackaged ${path.relative(root, zipPath)}`);
