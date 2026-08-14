/**
 * Tauri desktop bridge: forwards browser capability calls to the injected
 * `window.__TAURI__` global (Tauri's `withGlobalTauri: true`). Framework-
 * agnostic — no React and no `@tauri-apps/api` dependency; the WebView host is
 * the only consumer, and every call degrades to a no-op outside a Tauri WebView.
 */

declare global {
  interface Window {
    __TAURI__?: {
      core?: {
        invoke(cmd: string, args?: Record<string, unknown>): Promise<unknown>
      }
    }
  }
}

/** Whether the current runtime is a Tauri WebView with the injected global. */
function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI__' in window
}

/**
 * Invoke a Tauri shell command through the injected global.
 * @param cmd - the Tauri command name (e.g. `open_directory_dialog`).
 * @param args - the command's named arguments.
 * @returns the command result, or `undefined` when the global is absent.
 */
export function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T | undefined> {
  if (typeof window === 'undefined') return Promise.resolve(undefined)
  const tauri = window.__TAURI__
  if (tauri === undefined || tauri.core === undefined) return Promise.resolve(undefined)
  return tauri.core.invoke(cmd, args) as Promise<T>
}

/** Native capabilities exposed to the dsh web UI by the Tauri desktop shell. */
export interface DesktopBridge {
  /** Whether the bridge is running inside a Tauri WebView. */
  readonly isDesktop: boolean
  /** Open a native directory-picker dialog; resolves the picked path or `null`. */
  openDirectoryDialog(): Promise<string | null>
  /** Post a native desktop notification. */
  notify(title: string, body: string): Promise<void>
  /** Enable or disable launching dsh at login. */
  setAutostart(enabled: boolean): Promise<void>
}

/**
 * Build the desktop bridge. Outside a Tauri WebView every call degrades to a
 * no-op (`null` / undefined) so the web UI is unchanged in a plain browser.
 * @returns the bridge over `window.__TAURI__` or its no-op fallback.
 */
export function createDesktopBridge(): DesktopBridge {
  const isDesktop = isTauri()
  return {
    isDesktop,
    async openDirectoryDialog(): Promise<string | null> {
      if (!isDesktop) return null
      const path = await invoke<string | null>('open_directory_dialog')
      return path ?? null
    },
    async notify(title: string, body: string): Promise<void> {
      if (!isDesktop) return
      await invoke('notify', { title, body })
    },
    async setAutostart(enabled: boolean): Promise<void> {
      if (!isDesktop) return
      await invoke('set_autostart', { enabled })
    },
  }
}
