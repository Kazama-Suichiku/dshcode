import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Shared path and version constants for the desktop sidecar pipeline.
// The Rust shell consumes exactly the layout these point at:
//   <node> <dsh-app>/node_modules/@deepseek-ai/dsh/lib/bin.js web --port 3080

const SCRIPTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESKTOP_DIR = path.resolve(SCRIPTS_DIR, '..');

/** apps/desktop/scripts/ */
export const SCRIPTS_DIR_PATH = SCRIPTS_DIR;
/** apps/desktop/src-tauri/sidecar/ */
export const SIDECAR_DIR = path.join(DESKTOP_DIR, 'src-tauri', 'sidecar');
/** apps/desktop/sidecar/node/ — the self-contained Node runtime. */
export const NODE_DIR = path.join(SIDECAR_DIR, 'node');
/** apps/desktop/sidecar/dsh-app/ — the installed DSH application. */
export const DSH_APP_DIR = path.join(SIDECAR_DIR, 'dsh-app');
/** apps/desktop/sidecar/dsh-app/node_modules/@deepseek-ai/dsh/lib/bin.js */
export const DSH_BIN_JS = path.join(
  DSH_APP_DIR,
  'node_modules',
  '@deepseek-ai',
  'dsh',
  'lib',
  'bin.js',
);
/** apps/desktop/scripts/.cache/ — downloaded archive cache (git-ignored). */
export const CACHE_DIR = path.join(SCRIPTS_DIR, '.cache');

export const DSH_PACKAGE = '@deepseek-ai/dsh';
export const DSH_VERSION = '0.1.0-rc.6';
/** DSH requires node ^22.19.0 || >=24.0.0; pin the latest v24 LTS. */
export const NODE_VERSION = '24.19.0';
/** MVP fixed port for the web profile. */
export const PORT = '3080';

/** Binary name for the current platform ('node.exe' on Windows, 'node' elsewhere). */
export const nodeBinaryName = () => (process.platform === 'win32' ? 'node.exe' : 'node');
