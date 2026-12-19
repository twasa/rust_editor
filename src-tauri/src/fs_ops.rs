use crate::error::AppError;
use crate::models::{DirEntryInfo, LineEnding, SearchMatch, StartupTarget, TextFilePayload};
use ignore::WalkBuilder;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::time::UNIX_EPOCH;

pub const DEFAULT_MAX_FILE_SIZE_BYTES: u64 = 10 * 1024 * 1024;
const UTF8_BOM: &[u8] = &[0xEF, 0xBB, 0xBF];
const BINARY_PROBE_LEN: usize = 8192;

const WINDOWS_RESERVED_NAMES: &[&str] = &[
    "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8",
    "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
];

pub fn validate_entry_name(name: &str) -> Result<(), AppError> {
    let trimmed = name.trim();
    if trimmed.is_empty() || trimmed == "." || trimmed == ".." {
        return Err(AppError::InvalidName(name.to_string()));
    }
    if trimmed.contains('/') || trimmed.contains('\\') || trimmed.contains('\0') {
        return Err(AppError::InvalidName(name.to_string()));
    }
    let stem = trimmed.split('.').next().unwrap_or("").to_ascii_uppercase();
    if WINDOWS_RESERVED_NAMES.contains(&stem.as_str()) {
        return Err(AppError::InvalidName(format!(
            "Reserved OS device name: {}",
            trimmed
        )));
    }
    Ok(())
}

pub fn is_binary(bytes: &[u8]) -> bool {
    let probe = &bytes[..bytes.len().min(BINARY_PROBE_LEN)];
    probe.contains(&0u8)
}

pub fn detect_line_ending(text: &str) -> LineEnding {
    if text.contains("\r\n") {
        LineEnding::Crlf
    } else {
        LineEnding::Lf
    }
}

fn modified_ms(meta: &fs::Metadata) -> u64 {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn entry_info_from_path(path: &Path) -> Result<DirEntryInfo, AppError> {
    let symlink_meta = fs::symlink_metadata(path)?;
    let is_symlink = symlink_meta.file_type().is_symlink();
    let meta = fs::metadata(path).unwrap_or(symlink_meta);
    let name = path
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| path.to_string_lossy().to_string());
    let is_dir = meta.is_dir();
    let extension = if is_dir {
        None
    } else {
        path.extension()
            .map(|e| e.to_string_lossy().to_ascii_lowercase())
    };
    Ok(DirEntryInfo {
        name,
        path: path.to_string_lossy().to_string(),
        is_dir,
        is_symlink,
        size: if is_dir { 0 } else { meta.len() },
        modified_ms: modified_ms(&meta),
        extension,
    })
}

pub fn list_dir(path: &Path, show_hidden: bool) -> Result<Vec<DirEntryInfo>, AppError> {
    if !path.exists() {
        return Err(AppError::NotFound(path.to_string_lossy().to_string()));
    }
    let mut entries = Vec::new();
    for entry in fs::read_dir(path)? {
        let entry = match entry {
            Ok(e) => e,
            Err(_) => continue,
        };
        let file_name = entry.file_name().to_string_lossy().to_string();
        if !show_hidden && file_name.starts_with('.') {
            continue;
        }
        if let Ok(info) = entry_info_from_path(&entry.path()) {
            entries.push(info);
        }
    }

    entries.sort_by(|a, b| {
        b.is_dir.cmp(&a.is_dir).then_with(|| {
            a.name
                .to_ascii_lowercase()
                .cmp(&b.name.to_ascii_lowercase())
        })
    });

    Ok(entries)
}

pub fn read_text_file(path: &Path, max_bytes: u64) -> Result<TextFilePayload, AppError> {
    if !path.exists() {
        return Err(AppError::NotFound(path.to_string_lossy().to_string()));
    }
    let meta = fs::metadata(path)?;
    let limit = if max_bytes == 0 {
        DEFAULT_MAX_FILE_SIZE_BYTES
    } else {
        max_bytes
    };
    if meta.len() > limit {
        return Err(AppError::FileTooLarge {
            size: meta.len(),
            max: limit,
        });
    }

    let raw = fs::read(path)?;
    if is_binary(&raw) {
        return Err(AppError::BinaryFileDetected);
    }

    let (has_bom, slice) = if raw.starts_with(UTF8_BOM) {
        (true, &raw[UTF8_BOM.len()..])
    } else {
        (false, raw.as_slice())
    };

    let text = std::str::from_utf8(slice).map_err(|_| AppError::InvalidUtf8)?;
    let line_ending = detect_line_ending(text);
    let normalized = if line_ending == LineEnding::Crlf {
        text.replace("\r\n", "\n")
    } else {
        text.to_string()
    };

    let name = path
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| path.to_string_lossy().to_string());

    Ok(TextFilePayload {
        path: path.to_string_lossy().to_string(),
        name,
        content: normalized,
        line_ending,
        has_bom,
        size_bytes: meta.len(),
        modified_ms: modified_ms(&meta),
    })
}

pub fn write_text_file(
    path: &Path,
    content: &str,
    line_ending: LineEnding,
    with_bom: bool,
) -> Result<u64, AppError> {
    let parent = path
        .parent()
        .ok_or_else(|| AppError::InvalidName(path.to_string_lossy().to_string()))?;
    if !parent.exists() {
        fs::create_dir_all(parent)?;
    }

    let normalized_lf = content.replace("\r\n", "\n");
    let encoded_text = match line_ending {
        LineEnding::Lf => normalized_lf,
        LineEnding::Crlf => normalized_lf.replace('\n', "\r\n"),
    };

    let mut bytes = Vec::with_capacity(encoded_text.len() + if with_bom { 3 } else { 0 });
    if with_bom {
        bytes.extend_from_slice(UTF8_BOM);
    }
    bytes.extend_from_slice(encoded_text.as_bytes());

    // Atomic write: write to sibling temp file, then replace target.
    let file_name = path
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "file".to_string());
    let temp_name = format!(".{}.{}.tmp", file_name, std::process::id());
    let temp_path = parent.join(temp_name);

    fs::write(&temp_path, &bytes)?;
    if let Err(err) = fs::rename(&temp_path, path) {
        // Fallback on Windows when target exists and rename fails
        if path.exists() {
            fs::copy(&temp_path, path)?;
            let _ = fs::remove_file(&temp_path);
        } else {
            let _ = fs::remove_file(&temp_path);
            return Err(AppError::Io(err));
        }
    }

    let meta = fs::metadata(path)?;
    Ok(modified_ms(&meta))
}

pub fn create_entry(parent: &Path, name: &str, is_dir: bool) -> Result<DirEntryInfo, AppError> {
    validate_entry_name(name)?;
    let target = parent.join(name.trim());
    if target.exists() {
        return Err(AppError::AlreadyExists(
            target.to_string_lossy().to_string(),
        ));
    }
    if is_dir {
        fs::create_dir(&target)?;
    } else {
        fs::write(&target, b"")?;
    }
    entry_info_from_path(&target)
}

pub fn rename_entry(path: &Path, new_name: &str) -> Result<DirEntryInfo, AppError> {
    validate_entry_name(new_name)?;
    if !path.exists() {
        return Err(AppError::NotFound(path.to_string_lossy().to_string()));
    }
    let parent = path
        .parent()
        .ok_or_else(|| AppError::InvalidName(path.to_string_lossy().to_string()))?;
    let target = parent.join(new_name.trim());
    if target.exists() {
        return Err(AppError::AlreadyExists(
            target.to_string_lossy().to_string(),
        ));
    }
    fs::rename(path, &target)?;
    entry_info_from_path(&target)
}

pub fn delete_to_trash(path: &Path) -> Result<(), AppError> {
    if !path.exists() {
        return Err(AppError::NotFound(path.to_string_lossy().to_string()));
    }
    trash::delete(path).map_err(|e| AppError::TrashError(e.to_string()))
}

pub fn search_files(
    root: &Path,
    query: &str,
    max_results: usize,
) -> Result<Vec<SearchMatch>, AppError> {
    if !root.exists() {
        return Err(AppError::NotFound(root.to_string_lossy().to_string()));
    }
    let needle = query.trim().to_ascii_lowercase();
    if needle.is_empty() {
        return Ok(Vec::new());
    }
    let limit = max_results.clamp(1, 500);
    let mut results = Vec::new();

    let walker = WalkBuilder::new(root)
        .hidden(true)
        .git_ignore(true)
        .max_depth(Some(12))
        .build();

    for entry in walker.flatten() {
        let p = entry.path();
        if p == root {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        let rel = p
            .strip_prefix(root)
            .unwrap_or(p)
            .to_string_lossy()
            .replace('\\', "/");

        if name.to_ascii_lowercase().contains(&needle) || rel.to_ascii_lowercase().contains(&needle)
        {
            results.push(SearchMatch {
                name,
                path: p.to_string_lossy().to_string(),
                relative_path: rel,
                is_dir: entry.file_type().map(|ft| ft.is_dir()).unwrap_or(false),
            });
            if results.len() >= limit {
                break;
            }
        }
    }

    Ok(results)
}

/// Safely reads a relative text asset (e.g., local `.css` referenced by an `.html` file)
/// strictly within the same directory or its subdirectories. Blocks path traversal.
pub fn read_local_asset(base_file: &Path, rel_path: &str) -> Result<String, AppError> {
    let rel = Path::new(rel_path);
    if rel.is_absolute()
        || rel
            .components()
            .any(|c| matches!(c, Component::ParentDir | Component::Prefix(_)))
    {
        return Err(AppError::PathTraversal(rel_path.to_string()));
    }

    let base_dir = base_file
        .parent()
        .ok_or_else(|| AppError::NotFound(base_file.to_string_lossy().to_string()))?;
    let canonical_base = fs::canonicalize(base_dir)?;
    let candidate: PathBuf = base_dir.join(rel);
    let canonical_target = fs::canonicalize(&candidate)?;

    if !canonical_target.starts_with(&canonical_base) {
        return Err(AppError::PathTraversal(rel_path.to_string()));
    }

    let payload = read_text_file(&canonical_target, 2 * 1024 * 1024)?;
    Ok(payload.content)
}

pub fn is_dir(path: &Path) -> bool {
    path.is_dir()
}

pub fn resolve_startup_paths(args: &[String]) -> Vec<StartupTarget> {
    let mut targets = Vec::new();
    for raw in args {
        let trimmed = raw.trim();
        if trimmed.is_empty() || trimmed.starts_with('-') {
            continue;
        }
        let path = Path::new(trimmed);
        if !path.exists() {
            continue;
        }
        let resolved = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
        // Strip Windows extended-length prefix \\?\ for clean UI display
        let display_path = resolved
            .to_string_lossy()
            .trim_start_matches(r"\\?\")
            .to_string();
        targets.push(StartupTarget {
            path: display_path,
            is_dir: resolved.is_dir(),
        });
    }
    targets
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn round_trip_utf8_cjk_crlf_and_bom() {
        let dir = tempdir().unwrap();
        let file = dir.path().join("notes.md");
        let original = "# 測試標題\n第二行內容\n";

        write_text_file(&file, original, LineEnding::Crlf, true).unwrap();
        let raw = fs::read(&file).unwrap();
        assert!(raw.starts_with(UTF8_BOM));
        assert!(raw.windows(2).any(|w| w == b"\r\n"));

        let loaded = read_text_file(&file, DEFAULT_MAX_FILE_SIZE_BYTES).unwrap();
        assert_eq!(loaded.content, original);
        assert_eq!(loaded.line_ending, LineEnding::Crlf);
        assert!(loaded.has_bom);
    }

    #[test]
    fn rejects_invalid_utf8_and_binary_files() {
        let dir = tempdir().unwrap();
        let invalid_utf8 = dir.path().join("bad.txt");
        fs::write(&invalid_utf8, [0xFF, 0xFE, 0xFD]).unwrap();
        assert!(matches!(
            read_text_file(&invalid_utf8, DEFAULT_MAX_FILE_SIZE_BYTES),
            Err(AppError::InvalidUtf8)
        ));

        let binary = dir.path().join("bin.dat");
        fs::write(&binary, b"hello\0world").unwrap();
        assert!(matches!(
            read_text_file(&binary, DEFAULT_MAX_FILE_SIZE_BYTES),
            Err(AppError::BinaryFileDetected)
        ));
    }

    #[test]
    fn rejects_files_exceeding_max_size() {
        let dir = tempdir().unwrap();
        let large = dir.path().join("big.txt");
        fs::write(&large, vec![b'a'; 1024]).unwrap();
        assert!(matches!(
            read_text_file(&large, 512),
            Err(AppError::FileTooLarge { .. })
        ));
    }

    #[test]
    fn list_dir_sorts_folders_first_and_filters_hidden() {
        let dir = tempdir().unwrap();
        fs::write(dir.path().join("z.txt"), "z").unwrap();
        fs::write(dir.path().join("a.md"), "a").unwrap();
        fs::write(dir.path().join(".secret"), "s").unwrap();
        fs::create_dir(dir.path().join("beta")).unwrap();
        fs::create_dir(dir.path().join("Alpha")).unwrap();

        let visible = list_dir(dir.path(), false).unwrap();
        let names: Vec<&str> = visible.iter().map(|e| e.name.as_str()).collect();
        assert_eq!(names, vec!["Alpha", "beta", "a.md", "z.txt"]);

        let all = list_dir(dir.path(), true).unwrap();
        assert!(all.iter().any(|e| e.name == ".secret"));
    }

    #[test]
    fn validates_entry_names_and_blocks_reserved_or_traversal() {
        assert!(validate_entry_name("valid.md").is_ok());
        assert!(validate_entry_name("../evil").is_err());
        assert!(validate_entry_name("a/b").is_err());
        assert!(validate_entry_name("CON.txt").is_err());
        assert!(validate_entry_name("NUL").is_err());
        assert!(validate_entry_name("   ").is_err());
    }

    #[test]
    fn create_rename_and_search_files() {
        let dir = tempdir().unwrap();
        let folder = create_entry(dir.path(), "docs", true).unwrap();
        assert!(folder.is_dir);

        let file = create_entry(Path::new(&folder.path), "draft.md", false).unwrap();
        let renamed = rename_entry(Path::new(&file.path), "guide.md").unwrap();
        assert_eq!(renamed.name, "guide.md");

        let hits = search_files(dir.path(), "guide", 20).unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].relative_path, "docs/guide.md");
    }

    #[test]
    fn read_local_asset_allows_sibling_css_and_blocks_traversal() {
        let dir = tempdir().unwrap();
        let html = dir.path().join("index.html");
        let css = dir.path().join("style.css");
        fs::write(&html, "<h1>Hi</h1>").unwrap();
        fs::write(&css, "h1 { color: red; }").unwrap();

        let loaded = read_local_asset(&html, "style.css").unwrap();
        assert_eq!(loaded, "h1 { color: red; }");

        assert!(matches!(
            read_local_asset(&html, "../outside.css"),
            Err(AppError::PathTraversal(_))
        ));
    }

    #[test]
    fn resolves_cli_startup_files_and_folders_while_ignoring_flags() {
        let dir = tempdir().unwrap();
        let file = dir.path().join("single.md");
        fs::write(&file, "# Single").unwrap();

        let args = vec![
            "--flag".to_string(),
            file.to_string_lossy().to_string(),
            dir.path().to_string_lossy().to_string(),
            dir.path().join("missing.txt").to_string_lossy().to_string(),
        ];

        let resolved = resolve_startup_paths(&args);
        assert_eq!(resolved.len(), 2);
        assert!(!resolved[0].is_dir);
        assert!(resolved[0].path.ends_with("single.md"));
        assert!(resolved[1].is_dir);
    }
}
