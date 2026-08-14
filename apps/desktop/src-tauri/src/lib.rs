use std::process::Child;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager, RunEvent};

struct SidecarState {
    child: Mutex<Option<Child>>,
}

impl Default for SidecarState {
    fn default() -> Self {
        Self { child: Mutex::new(None) }
    }
}

fn node_binary_name() -> &'static str {
    if cfg!(windows) { "node.exe" } else { "node" }
}

fn resolve_sidecar_paths(app: &AppHandle) -> Option<(std::path::PathBuf, std::path::PathBuf)> {
    let mut roots: Vec<std::path::PathBuf> = Vec::new();
    // Dev-mode root FIRST: the real sidecar under the source tree. It must win
    // over the bundled resource copy — copy_resources' recursive copy of
    // node_modules corrupts symlinks, so the duplicate must never shadow it.
    roots.push(std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("sidecar"));
    // Bundled-mode root: the resources directory (release installs).
    if let Ok(res) = app.path().resource_dir() {
        roots.push(res.join("sidecar"));
    }
    for root in roots {
        let node_bin = root.join("node").join(node_binary_name());
        let dsh_app = root.join("dsh-app");
        if node_bin.exists() && dsh_app.exists() {
            return Some((node_bin, dsh_app));
        }
    }
    None
}

fn spawn_sidecar(app: &AppHandle) -> Result<Child, String> {
    let (node_bin, dsh_app) = resolve_sidecar_paths(app)
        .ok_or_else(|| "sidecar node binary or dsh-app not found".to_string())?;
    let bin_js = dsh_app.join("node_modules").join("@deepseek-ai").join("dsh").join("lib").join("bin.js");
    if !bin_js.exists() {
        return Err(format!("DSH entry not found: {}", bin_js.display()));
    }
    let mut cmd = std::process::Command::new(&node_bin);
    cmd.arg(&bin_js).arg("web").arg("--port").arg("3080");
    cmd.stdout(std::process::Stdio::null());
    cmd.stderr(std::process::Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd.spawn().map_err(|e| format!("failed to spawn sidecar: {e}"))
}

fn kill_sidecar(app: &AppHandle) {
    let state = match app.try_state::<SidecarState>() { Some(s) => s, None => return };
    let mut guard = match state.child.lock() { Ok(g) => g, Err(_) => return };
    if let Some(mut child) = guard.take() {
        let pid = child.id();
        #[cfg(windows)]
        {
            let _ = std::process::Command::new("taskkill")
                .args(["/PID", &pid.to_string(), "/T", "/F"])
                .output();
        }
        #[cfg(not(windows))]
        {
            let _ = child.kill();
        }
        let _ = child.wait();
    }
}

fn show_main_window(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn show_error(app: &AppHandle, msg: String) {
    let app = app.clone();
    let _ = app.clone().run_on_main_thread(move || {
        use tauri_plugin_dialog::DialogExt;
        app.dialog()
            .message(msg)
            .title("Sidecar error")
            .kind(tauri_plugin_dialog::MessageDialogKind::Error)
            .show(|_| {});
    });
}

fn setup_sidecar(app: &AppHandle) {
    let child = match spawn_sidecar(app) {
        Ok(c) => c,
        Err(e) => { show_error(app, e); return; }
    };
    if let Some(state) = app.try_state::<SidecarState>() {
        if let Ok(mut guard) = state.child.lock() { *guard = Some(child); }
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let deadline = Instant::now() + Duration::from_secs(30);
        loop {
            if tokio::net::TcpStream::connect(("127.0.0.1", 3080u16)).await.is_ok() {
                show_main_window(&app);
                break;
            }
            if Instant::now() >= deadline {
                show_error(&app, "DSH server did not become ready within 30s".to_string());
                break;
            }
            tokio::time::sleep(Duration::from_millis(500)).await;
        }
    });
}

#[tauri::command]
async fn open_directory_dialog(app: AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::{DialogExt, FilePath};
    match app.dialog().file().blocking_pick_folder() {
        Some(FilePath::Path(p)) => Ok(Some(p.to_string_lossy().into_owned())),
        Some(FilePath::Url(u)) => Ok(Some(u.to_string())),
        None => Ok(None),
    }
}

#[tauri::command]
fn notify(title: String, body: String, app: AppHandle) -> Result<(), String> {
    use tauri_plugin_notification::NotificationExt;
    app.notification().builder().title(title).body(body).show().map_err(|e| e.to_string())
}

#[tauri::command]
fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
    use tauri_plugin_autostart::ManagerExt;
    let manager = app.autolaunch();
    if enabled { manager.enable().map_err(|e| e.to_string()) }
    else { manager.disable().map_err(|e| e.to_string()) }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .manage(SidecarState::default())
        .setup(|app| {
            setup_sidecar(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![open_directory_dialog, notify, set_autostart])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            match event {
                RunEvent::Exit | RunEvent::ExitRequested { .. } => kill_sidecar(app),
                _ => {}
            }
        });
}
