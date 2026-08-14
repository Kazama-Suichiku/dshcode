#!/usr/bin/env node
// Downloads the official Node.js binary for the current platform/arch and
// installs it at apps/desktop/sidecar/node/<bin>, with no system-Node
// dependency at runtime. Uses only Node built-ins. Idempotent: skips when the
// binary is already present and reports the expected version.

import { spawnSync } from 'node:child_process';
import { createWriteStream, existsSync } from 'node:fs';
import { chmod, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import { extractTarGzEntry, extractZipEntry } from './lib/archive.mjs';
import { CACHE_DIR, NODE_DIR, NODE_VERSION, nodeBinaryName } from './lib/paths.mjs';

const DIST_ROOT = `https://nodejs.org/dist/v${NODE_VERSION}`;

// platform/arch -> node dist directory + archive extension. Scope is the
// desktop contract (Windows + macOS); Linux is intentionally unsupported.
const TARGETS = {
  'win32-x64': { dir: 'win-x64', ext: 'zip' },
  'win32-arm64': { dir: 'win-arm64', ext: 'zip' },
  'darwin-x64': { dir: 'darwin-x64', ext: 'tar.gz' },
  'darwin-arm64': { dir: 'darwin-arm64', ext: 'tar.gz' },
};

/** @returns {{ dir: string, ext: string }} */
function target() {
  const key = `${process.platform}-${process.arch}`;
  const t = TARGETS[key];
  if (!t) {
    throw new Error(
      `[fetch-node] unsupported platform/arch "${key}" (supported: ${Object.keys(TARGETS).join(', ')})`,
    );
  }
  return t;
}

/** @param {string} binPath @returns {string} `vX.Y.Z` reported by the binary */
function reportedVersion(binPath) {
  const res = spawnSync(binPath, ['--version'], { encoding: 'utf8' });
  if (res.error) throw new Error(`[fetch-node] failed to run ${binPath}: ${res.error.message}`);
  return (res.stdout || '').trim();
}

/**
 * Stream a URL to a file, printing progress to stderr.
 * @param {string} url
 * @param {string} dest
 */
async function download(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok || !res.body) {
    throw new Error(`[fetch-node] download failed: ${url} -> ${res.status} ${res.statusText}`);
  }
  const total = Number(res.headers.get('content-length')) || 0;
  let received = 0;
  let lastMiB = -1;
  const progress = new Transform({
    transform(chunk, _enc, cb) {
      received += chunk.length;
      const miB = Math.floor(received / (1024 * 1024));
      if (total > 0 && miB !== lastMiB) {
        lastMiB = miB;
        process.stderr.write(
          `  ${miB} / ${(total / 1024 / 1024).toFixed(1)} MB\r`,
        );
      }
      cb(null, chunk);
    },
  });
  const tmp = `${dest}.part`;
  await pipeline(Readable.fromWeb(res.body), progress, createWriteStream(tmp));
  process.stderr.write('\n');
  await rm(dest, { force: true });
  await rename(tmp, dest);
}

async function main() {
  const binName = nodeBinaryName();
  const binPath = path.join(NODE_DIR, binName);
  const expected = `v${NODE_VERSION}`;

  if (existsSync(binPath)) {
    const actual = reportedVersion(binPath);
    if (actual === expected) {
      console.log(`[fetch-node] ${binPath} already present (${actual}); skipping.`);
      return;
    }
    console.log(`[fetch-node] ${binPath} reports ${actual}, expected ${expected}; replacing.`);
    await rm(binPath, { force: true });
  }

  const { dir, ext } = target();
  const archiveName = `node-v${NODE_VERSION}-${dir}.${ext}`;
  const archivePath = path.join(CACHE_DIR, archiveName);
  const url = `${DIST_ROOT}/${archiveName}`;

  await mkdir(CACHE_DIR, { recursive: true });
  await mkdir(NODE_DIR, { recursive: true });

  if (existsSync(archivePath)) {
    console.log(`[fetch-node] using cached archive ${archivePath}`);
  } else {
    console.log(`[fetch-node] downloading ${url}`);
    await download(url, archivePath);
  }

  const archive = await readFile(archivePath);
  const data =
    ext === 'zip' ? extractZipEntry(archive, binName) : extractTarGzEntry(archive, binName);
  await writeFile(binPath, data);
  if (process.platform !== 'win32') await chmod(binPath, 0o755);

  const actual = reportedVersion(binPath);
  if (actual !== expected) {
    throw new Error(`[fetch-node] extracted binary reports ${actual}, expected ${expected}`);
  }
  console.log(`[fetch-node] installed ${binPath} (${actual})`);
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
