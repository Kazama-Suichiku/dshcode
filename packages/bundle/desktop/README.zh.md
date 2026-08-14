# `@deepseek-ai/dsh-desktop`

[English](README.md) | 中文

dsh 桌面界面组合包。[`cordis.patch.yml`](cordis.patch.yml) 是叠加在 [`dsh-web-app`](../web-app/README.md) 之上的单个 insert 层：它把 [`dsh-client-ui-desktop`](../../client/ui-desktop/README.md) 条目挂载进浏览器插件清单，让 Tauri WebView 壳层可以经 `window.__TAURI__` 调用其原生命令（目录对话框、通知、开机自启动）。它是与 [`dsh-headless`](../headless/README.md) 同一 base 之上的同级界面——它不重述 web-app 补丁，而是在其之上叠加桌面桥接。

## 模型体验

无。该组合包只插入桌面桥接的客户端条目；这里没有任何内容进入模型请求。

#### KV Cache 影响

无；该包既不组装也不发送提供方请求。

## 已知限制与暂缓事项

- **纯补丁载体**——该组合包的实质是 `cordis.patch.yml`；被挂载条目的行为属于 `dsh-client-ui-desktop`，后者在 Tauri WebView 之外会降级为无操作。
