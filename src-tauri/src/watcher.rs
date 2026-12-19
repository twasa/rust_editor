use crate::error::AppError;
use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
use parking_lot::Mutex;
use serde::Serialize;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FsChangedEvent {
    pub paths: Vec<String>,
    pub kind: String,
}

pub struct FsWatcherState {
    watcher: Mutex<Option<RecommendedWatcher>>,
    watched_root: Mutex<Option<PathBuf>>,
}

impl Default for FsWatcherState {
    fn default() -> Self {
        Self {
            watcher: Mutex::new(None),
            watched_root: Mutex::new(None),
        }
    }
}

impl FsWatcherState {
    pub fn watch_dir(&self, app: AppHandle, dir: &Path) -> Result<(), AppError> {
        let mut guard = self.watcher.lock();
        *guard = None;

        let app_handle = app.clone();
        let mut watcher = notify::recommended_watcher(move |res: notify::Result<Event>| {
            if let Ok(event) = res {
                let paths: Vec<String> = event
                    .paths
                    .iter()
                    .map(|p| p.to_string_lossy().to_string())
                    .collect();
                if !paths.is_empty() {
                    let payload = FsChangedEvent {
                        paths,
                        kind: format!("{:?}", event.kind),
                    };
                    let _ = app_handle.emit("fs:changed", payload);
                }
            }
        })
        .map_err(|e| AppError::WatcherError(e.to_string()))?;

        watcher
            .watch(dir, RecursiveMode::Recursive)
            .map_err(|e| AppError::WatcherError(e.to_string()))?;

        *guard = Some(watcher);
        *self.watched_root.lock() = Some(dir.to_path_buf());
        Ok(())
    }
}
