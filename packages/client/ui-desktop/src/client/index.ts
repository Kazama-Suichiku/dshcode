/**
 * Desktop bridge plugin: provides the Tauri shell's native capabilities
 * (directory dialog, notification, autostart) to the browser UI through a
 * framework-agnostic bridge over the injected `window.__TAURI__` global.
 */
import type { Context } from '@deepseek-ai/cordis'
import { createDesktopBridge, type DesktopBridge } from './bridge.ts'

export type { DesktopBridge } from './bridge.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Native capability bridge; every call degrades to a no-op outside a Tauri WebView. */
    desktop: DesktopBridge
  }
}

/** The desktop bridge depends on no client services. */
export const inject: readonly string[] = []

/**
 * Provide the desktop bridge.
 * @param ctx - Client Cordis context.
 */
export function apply(ctx: Context): void {
  ctx.provide('desktop', createDesktopBridge())
}
