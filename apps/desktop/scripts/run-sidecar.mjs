#!/usr/bin/env node
// Launches the sidecar for manual verification:
//   <node> <dsh-app>/node_modules/@deepseek-ai/dsh/lib/bin.js web --port 3080
// The child inherits stdio; SIGINT/SIGTERM are forwarded so Ctrl+C stops it.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

import { DSH_BIN_JS, NODE_DIR, PORT, nodeBinaryName } from './lib/paths.mjs';

const nodeBin = path.join(NODE_DIR, nodeBinaryName());

if (!existsSync(nodeBin)) {
  console.error(`[run-sidecar] node binary not found: ${nodeBin}`);
  console.error(`[run-sidecar] run: node scripts/fetch-node.mjs`);
  process.exit(1);
}
if (!existsSync(DSH_BIN_JS)) {
  console.error(`[run-sidecar] dsh bin not found: ${DSH_BIN_JS}`);
  console.error(`[run-sidecar] run: node scripts/assemble-sidecar.mjs`);
  process.exit(1);
}

const args = [DSH_BIN_JS, 'web', '--port', PORT];
console.log(`[run-sidecar] $ "${nodeBin}" ${args.map((a) => `"${a}"`).join(' ')}`);

const child = spawn(nodeBin, args, { stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => child.kill(sig));
}
child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
