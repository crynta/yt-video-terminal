mod pty;

use std::sync::Mutex;

use tauri::ipc::{Channel, Response};
use tauri::State;

use pty::{default_shell, PtySession};

#[derive(Default)]
struct AppState(Mutex<Option<PtySession>>);

#[tauri::command]
fn pty_spawn(
    state: State<'_, AppState>,
    cols: u16,
    rows: u16,
    on_output: Channel<Response>,
) -> Result<(), String> {
    let session = PtySession::spawn(&default_shell(), cols, rows, on_output)?;
    // Replacing the slot drops any previous session, killing its shell.
    *state.0.lock().map_err(|e| e.to_string())? = Some(session);
    Ok(())
}

#[tauri::command]
fn pty_write(state: State<'_, AppState>, data: String) -> Result<(), String> {
    if let Some(session) = state.0.lock().map_err(|e| e.to_string())?.as_mut() {
        session.write(data.as_bytes())?;
    }
    Ok(())
}

#[tauri::command]
fn pty_resize(state: State<'_, AppState>, cols: u16, rows: u16) -> Result<(), String> {
    if let Some(session) = state.0.lock().map_err(|e| e.to_string())?.as_ref() {
        session.resize(cols, rows)?;
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![pty_spawn, pty_write, pty_resize])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
