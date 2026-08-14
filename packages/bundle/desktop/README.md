# `@deepseek-ai/dsh-desktop`

English | [中文](README.zh.md)

The dsh desktop-surface bundle. [`cordis.patch.yml`](cordis.patch.yml) is a single insert layer applied over [`dsh-web-app`](../web-app/README.md): it mounts the [`dsh-client-ui-desktop`](../../client/ui-desktop/README.md) row into the browser plugin roster, so a Tauri WebView shell can call its native commands (directory dialog, notification, autostart) through `window.__TAURI__`. It is a sibling surface over the same base as [`dsh-headless`](../headless/README.md) — it does not restate the web-app patch; it adds the desktop bridge on top of it.

## Model Experience

None, as the bundle only inserts the desktop bridge client row; nothing here reaches a model request.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

- **Patch-only carrier** — the bundle's substance is `cordis.patch.yml`; the mounted row's behavior belongs to `dsh-client-ui-desktop`, which degrades to a no-op outside a Tauri WebView.
