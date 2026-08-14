# Desktop sidecar packaging

Builds the self-contained Node runtime + DSH app that the Tauri shell spawns as
a sidecar, so a packaged desktop app never relies on the user's system Node.

All scripts are plain Node ESM (`.mjs`) and use only Node built-ins — no new
runtime dependencies. Run them from `apps/desktop/scripts/` (paths are resolved
relative to each script, so the working directory does not matter).

## Commands

```sh
node fetch-node.mjs         # 1. download the official Node binary into sidecar/node/
node assemble-sidecar.mjs   # 2. npm-install @deepseek-ai/dsh into sidecar/dsh-app/ and validate
node run-sidecar.mjs        # 3. launch <node> .../bin.js web --port 3080 for manual verification
```

### `fetch-node.mjs`

Downloads the official Node.js binary for the current platform/arch from
`nodejs.org` dist, caches the archive under `scripts/.cache/`, and strips the
archive's leading directory so the binary lands directly at
`sidecar/node/node.exe` (Windows) or `sidecar/node/node` (macOS).

- Node version: `24.19.0` (latest v24 LTS, satisfies DSH's `^22.19 || >=24`).
  Override with `DSH_NODE_VERSION=vX.Y.Z node fetch-node.mjs`.
- Supported targets: `win32-x64`, `win32-arm64`, `darwin-x64`, `darwin-arm64`.
- Idempotent: if the binary is already present and reports the expected version,
  it skips the download and extraction.

### `assemble-sidecar.mjs`

Creates `sidecar/dsh-app/package.json` if missing, then runs
`npm install @deepseek-ai/dsh@0.1.0-rc.6 --omit=dev --no-audit --no-fund` so the
full dependency closure (including the bundled frontend dist inside
`@deepseek-ai/dsh-web-frontend`) is present. Finally it validates that
`sidecar/dsh-app/node_modules/@deepseek-ai/dsh/lib/bin.js` exists.

The `node_modules` tree is deliberately preserved — `dsh` resolves plugins and
bare specifiers through the Cordis loader, so it must not be single-filed
(Node SEA/pkg).

### `run-sidecar.mjs`

Launches `<node> <dsh-app>/node_modules/@deepseek-ai/dsh/lib/bin.js web --port 3080`
with inherited stdio for manual verification. Ctrl+C stops it. Expect a startup
line pointing at `http://127.0.0.1:3080`.

## Expected tree

```text
apps/desktop/
├── scripts/
│   ├── fetch-node.mjs
│   ├── assemble-sidecar.mjs
│   ├── run-sidecar.mjs
│   ├── README.md
│   ├── lib/
│   │   ├── paths.mjs      # shared path/version constants
│   │   └── archive.mjs    # dependency-free zip + tar.gz extraction
│   └── .cache/            # downloaded node archives (git-ignored)
└── sidecar/
    ├── node/              # node.exe / node (git-ignored)
    │   └── node.exe       #   (Windows)
    └── dsh-app/
        ├── package.json
        ├── package-lock.json
        └── node_modules/  # git-ignored
            └── @deepseek-ai/
                ├── dsh/lib/bin.js   # <-- what the shell launches
                └── dsh-web-frontend/  # bundled web UI dist
```

The Rust shell consumes exactly:

```text
<node> <dsh-app>/node_modules/@deepseek-ai/dsh/lib/bin.js web --port 3080
```

where `<node>` is `sidecar/node/node.exe` (Windows) or `sidecar/node/node`
(macOS). MVP port is fixed at `3080`.
