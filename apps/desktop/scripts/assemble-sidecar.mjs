#!/usr/bin/env node
// Assembles the sidecar app: installs @deepseek-ai/dsh and its full dependency
// closure (including the bundled frontend dist) into
// apps/desktop/sidecar/dsh-app/, then validates the bin the Rust shell launches.

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { DSH_APP_DIR, DSH_BIN_JS, DSH_PACKAGE, DSH_VERSION } from './lib/paths.mjs';

const FRONTEND_PKG_DIR = path.join(DSH_APP_DIR, 'node_modules', '@deepseek-ai', 'dsh-web-frontend');

/** @param {string} cmd @param {string} cwd */
function run(cmd, cwd) {
  console.log(`[assemble-sidecar] $ ${cmd}`);
  const res = spawnSync(cmd, { cwd, shell: true, stdio: 'inherit' });
  if (res.status !== 0) throw new Error(`[assemble-sidecar] command failed (exit ${res.status}): ${cmd}`);
}

async function main() {
  await mkdir(DSH_APP_DIR, { recursive: true });

  const pkgPath = path.join(DSH_APP_DIR, 'package.json');
  if (!existsSync(pkgPath)) {
    const pkg = {
      name: 'dsh-sidecar-app',
      private: true,
      version: '0.0.0',
      description: 'Bundled @deepseek-ai/dsh runtime for the desktop sidecar.',
    };
    await writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    console.log(`[assemble-sidecar] wrote ${pkgPath}`);
  }

  // --omit=dev keeps the closure runtime-only; the node_modules tree is
  // preserved as-is because dsh resolves plugins via the Cordis loader.
  // --dangerously-allow-all-scripts: the closure ships native deps (koffi,
  // node-pty) whose install scripts fetch platform prebuilds, and a machine
  // with an `allow-scripts` allowlist in ~/.npmrc would otherwise silently
  // skip them and produce a broken, non-self-contained sidecar. This is an
  // isolated, pinned install of one public package, so running scripts is safe.
  run(
    `npm install ${DSH_PACKAGE}@${DSH_VERSION} --omit=dev --no-audit --no-fund --dangerously-allow-all-scripts`,
    DSH_APP_DIR,
  );

  if (!existsSync(DSH_BIN_JS)) {
    throw new Error(`[assemble-sidecar] expected bin not found: ${DSH_BIN_JS}`);
  }
  console.log(`[assemble-sidecar] ok: ${DSH_BIN_JS}`);

  if (existsSync(FRONTEND_PKG_DIR)) {
    console.log(`[assemble-sidecar] ok: frontend dist present at @deepseek-ai/dsh-web-frontend`);
  } else {
    console.warn(`[assemble-sidecar] warn: @deepseek-ai/dsh-web-frontend not found (web UI may be empty)`);
  }

  console.log(`[assemble-sidecar] done.`);
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
