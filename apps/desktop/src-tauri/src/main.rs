// GUI subsystem on Windows: the desktop app must never open a console window.
// Unconditional (not just release) because the sidecar carries the logs and a
// debug console would confuse end users.
#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

fn main() {
    dsh_desktop_lib::run()
}
