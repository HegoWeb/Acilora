import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const nextPkgDir = path.join(projectRoot, 'node_modules', 'next');
const nextBinDir = path.join(nextPkgDir, 'dist', 'bin');
const nextBinPath = path.join(nextBinDir, 'next');

fs.mkdirSync(nextBinDir, { recursive: true });

fs.writeFileSync(
  path.join(nextPkgDir, 'package.json'),
  JSON.stringify(
    {
      name: 'next',
      version: '15.0.0-acilora-bridge',
      private: true,
    },
    null,
    2
  ) + '\n',
  'utf8'
);

const runnerScript = `#!/usr/bin/env node
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const serverEntry = path.resolve(__dirname, '../../../../server/prodServer.mjs');
import(pathToFileURL(serverEntry).href).catch((err) => {
  console.error('[Acilora] Failed to start server:', err);
  process.exit(1);
});
`;

fs.writeFileSync(nextBinPath, runnerScript, { encoding: 'utf8', mode: 0o755 });
try {
  fs.chmodSync(nextBinPath, 0o755);
} catch {
  // Ignore chmod errors on Windows
}
