# @deepseek-ai/dsh-client-ui-desktop

[English](README.md) | 中文

桌面桥接插件：通过注入的 `window.__TAURI__` 全局对象，将 Tauri 壳层的原生能力（目录选择器、系统通知、开机自启动）暴露给 dsh Web UI。桥接层与框架无关（不依赖 React，也不依赖 `@tauri-apps/api`），在 Tauri WebView 之外会降级为无操作，因此同一份 Web 打包产物在普通浏览器中也能原样运行。

节点侧（[`src/index.ts`](src/index.ts)）在宿主上不做任何事——桌面桥接仅存在于浏览器侧。浏览器侧（[`src/client/index.ts`](src/client/index.ts)）以 `DesktopBridge` 的形式提供 `ctx.desktop`，包含三个调用：`openDirectoryDialog()`（调用 `open_directory_dialog`，解析出所选路径或 `null`）、`notify(title, body)`（以 `{ title, body }` 调用 `notify`）、`setAutostart(enabled)`（以 `{ enabled }` 调用 `set_autostart`）。检测逻辑为 `typeof window !== 'undefined' && '__TAURI__' in window`；每次调用都经 `window.__TAURI__.core.invoke` 转发，在全局对象缺失时回退为 `null`/无操作。`/client` 只导出插件主体（`apply`／`inject`）与 `DesktopBridge` 契约类型。

## 模型体验

无。桥接层只向 WebView 暴露原生 UI 能力；这里没有任何内容进入模型请求。

#### KV Cache 影响

无；该包既不组装也不发送提供方请求。

## 已知限制与暂缓事项

- **在 Tauri WebView 之外为无操作**——当 `window.__TAURI__` 缺失时（普通浏览器、测试、非桌面界面），桥接层降级为 `null`/无操作；注入全局对象并实现这三个命令是 Tauri 壳层的职责。
- **能力集合固定**——只桥接 Tauri 壳层实现的三个命令（`open_directory_dialog`、`notify`、`set_autostart`）；扩展能力需要在 Rust 壳层添加对应命令，并在此处新增 `DesktopBridge` 方法。
