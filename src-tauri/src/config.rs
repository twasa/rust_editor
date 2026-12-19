use crate::error::AppError;
use crate::models::AppSettings;
use std::fs;
use std::path::{Path, PathBuf};

pub fn resolve_config_dir() -> PathBuf {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            if dir.join("portable.flag").exists()
                || std::env::var("RE_PORTABLE").as_deref() == Ok("1")
            {
                return dir.to_path_buf();
            }
        }
    }
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("rust-editor")
}

pub fn load_settings_from(path: &Path) -> AppSettings {
    if !path.exists() {
        return AppSettings::default();
    }
    match fs::read_to_string(path) {
        Ok(raw) => match serde_json::from_str::<AppSettings>(&raw) {
            Ok(settings) => settings,
            Err(_) => {
                // Backup corrupted settings before falling back to defaults
                let backup = path.with_extension("json.bak");
                let _ = fs::copy(path, backup);
                AppSettings::default()
            }
        },
        Err(_) => AppSettings::default(),
    }
}

pub fn save_settings_to(path: &Path, settings: &AppSettings) -> Result<(), AppError> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let json =
        serde_json::to_string_pretty(settings).map_err(|e| AppError::Serde(e.to_string()))?;
    let temp = path.with_extension("json.tmp");
    fs::write(&temp, json)?;
    if fs::rename(&temp, path).is_err() {
        fs::copy(&temp, path)?;
        let _ = fs::remove_file(&temp);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn settings_round_trip_and_corrupt_backup() {
        let dir = tempdir().unwrap();
        let file = dir.path().join("settings.json");

        let custom = AppSettings {
            theme: "light".to_string(),
            font_size: 16,
            recent_folders: vec!["/tmp/demo".to_string()],
            ..Default::default()
        };

        save_settings_to(&file, &custom).unwrap();
        let loaded = load_settings_from(&file);
        assert_eq!(loaded, custom);

        // Corrupt the settings file and verify fallback + backup
        fs::write(&file, "{ invalid json").unwrap();
        let fallback = load_settings_from(&file);
        assert_eq!(fallback, AppSettings::default());
        assert!(file.with_extension("json.bak").exists());
    }
}
