pub mod config;
pub mod error;
pub mod format_ops;
pub mod fs_ops;
pub mod models;
pub mod watcher;

use crate::models::{
    AppSettings, DirEntryInfo, FormatResult, LineEnding, SearchMatch, StartupTarget,
    TextFilePayload,
};
use crate::watcher::FsWatcherState;
use std::path::Path;
use tauri::{AppHandle, State};

struct StartupState(Vec<StartupTarget>);

#[tauri::command]
fn list_dir(path: String, show_hidden: bool) -> Result<Vec<DirEntryInfo>, String> {
    fs_ops::list_dir(Path::new(&path), show_hidden).map_err(Into::into)
}

#[tauri::command]
fn read_text_file(path: String, max_bytes: Option<u64>) -> Result<TextFilePayload, String> {
    let limit = max_bytes.unwrap_or(fs_ops::DEFAULT_MAX_FILE_SIZE_BYTES);
    fs_ops::read_text_file(Path::new(&path), limit).map_err(Into::into)
}

#[tauri::command]
fn write_text_file(
    path: String,
    content: String,
    line_ending: LineEnding,
    with_bom: bool,
) -> Result<u64, String> {
    fs_ops::write_text_file(Path::new(&path), &content, line_ending, with_bom).map_err(Into::into)
}

#[tauri::command]
fn create_entry(parent: String, name: String, is_dir: bool) -> Result<DirEntryInfo, String> {
    fs_ops::create_entry(Path::new(&parent), &name, is_dir).map_err(Into::into)
}

#[tauri::command]
fn rename_entry(path: String, new_name: String) -> Result<DirEntryInfo, String> {
    fs_ops::rename_entry(Path::new(&path), &new_name).map_err(Into::into)
}

#[tauri::command]
fn delete_to_trash(path: String) -> Result<(), String> {
    fs_ops::delete_to_trash(Path::new(&path)).map_err(Into::into)
}

#[tauri::command]
fn search_files(
    root: String,
    query: String,
    max_results: Option<usize>,
) -> Result<Vec<SearchMatch>, String> {
    fs_ops::search_files(Path::new(&root), &query, max_results.unwrap_or(100)).map_err(Into::into)
}

#[tauri::command]
fn read_local_asset(base_file: String, rel_path: String) -> Result<String, String> {
    fs_ops::read_local_asset(Path::new(&base_file), &rel_path).map_err(Into::into)
}

#[tauri::command]
fn validate_and_format(format: String, content: String) -> FormatResult {
    format_ops::validate_and_format(&format, &content)
}

#[tauri::command]
fn pick_folder() -> Option<String> {
    rfd::FileDialog::new()
        .pick_folder()
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
fn pick_file() -> Option<String> {
    rfd::FileDialog::new()
        .pick_file()
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
fn save_file_dialog(default_name: Option<String>) -> Option<String> {
    let mut dialog = rfd::FileDialog::new();
    if let Some(name) = default_name {
        dialog = dialog.set_file_name(name);
    }
    dialog.save_file().map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
fn reveal_in_os(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    let to_open = if target.is_file() {
        target.parent().unwrap_or(target)
    } else {
        target
    };
    open::that(to_open).map_err(|e| e.to_string())
}

#[tauri::command]
fn watch_workspace(
    app: AppHandle,
    state: State<'_, FsWatcherState>,
    dir: String,
) -> Result<(), String> {
    state.watch_dir(app, Path::new(&dir)).map_err(Into::into)
}

#[tauri::command]
fn load_settings() -> AppSettings {
    let path = config::resolve_config_dir().join("settings.json");
    config::load_settings_from(&path)
}

#[tauri::command]
fn save_settings(settings: AppSettings) -> Result<(), String> {
    let path = config::resolve_config_dir().join("settings.json");
    config::save_settings_to(&path, &settings).map_err(Into::into)
}

#[tauri::command]
fn get_startup_paths(state: State<'_, StartupState>) -> Vec<StartupTarget> {
    state.0.clone()
}

#[tauri::command]
fn is_dir(path: String) -> bool {
    fs_ops::is_dir(Path::new(&path))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let cli_args: Vec<String> = std::env::args().skip(1).collect();
    let startup_targets = fs_ops::resolve_startup_paths(&cli_args);

    tauri::Builder::default()
        .manage(FsWatcherState::default())
        .manage(StartupState(startup_targets))
        .invoke_handler(tauri::generate_handler![
            list_dir,
            read_text_file,
            write_text_file,
            create_entry,
            rename_entry,
            delete_to_trash,
            search_files,
            read_local_asset,
            validate_and_format,
            pick_folder,
            pick_file,
            save_file_dialog,
            reveal_in_os,
            watch_workspace,
            load_settings,
            save_settings,
            get_startup_paths,
            is_dir,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Rust Editor");
}
