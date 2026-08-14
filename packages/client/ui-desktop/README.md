# @deepseek-ai/dsh-client-ui-desktop

English | [中文](README.zh.md)

Desktop bridge plugin: exposes the Tauri shell's native capabilities (directory picker, notification, autostart) to the dsh web UI over the injected `window.__TAURI__` global. The bridge is framework-agnostic (no React and no `@tauri-apps/api` dependency) and degrades to a no-op outside a Tauri WebView, so the same web bundle runs unchanged in a plain browser.

The node half ([`src/index.ts`](src/index.ts)) does nothing on the host — desktop bridging is browser-only. The browser half ([`src/client/index.ts`](src/client/index.ts)) provides `ctx.desktop` as a `DesktopBridge` with three calls: `openDirectoryDialog()` (invokes `open_directory_dialog`, resolving the picked path or `null`), `notify(title, body)` (invokes `notify` with `{ title, body }`), and `setAutostart(enabled)` (invokes `set_autostart` with `{ enabled }`). Detection uses `typeof window !== 'undefined' && '__TAURI__' in window`; every call forwards through `window.__TAURI__.core.invoke` and falls back to `null`/no-op when the global is absent. The `/client` exports are the plugin body (`apply`/`inject`) plus the `DesktopBridge` contract type only.

## Model Experience

None, as the bridge exposes native UI capabilities to the WebView; nothing here reaches a model request.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

- **No-op outside a Tauri WebView** — the bridge degrades to `null`/no-op when `window.__TAURI__` is absent (plain browsers, tests, non-desktop surfaces); it is the Tauri shell's job to inject the global and implement the three commands.
- **Capability set is fixed** — only the three commands the Tauri shell implements (`open_directory_dialog`, `notify`, `set_autostart`) are bridged; extending the surface requires a matching command in the Rust shell and a new `DesktopBridge` method here.
