# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [0.1.1] - 2026-12-21

### Changed
- Replaced application icon assets (`src-tauri/icons/`) across desktop (Windows `.ico` / Store logos, macOS `.icns`, Linux PNGs) and mobile bundles.

## [0.1.0] - 2026-12-20

### Added
- Initial cross-platform Tauri 2 + React 18 + CodeMirror 6 desktop text editor (`rust_editor`).
- Rust backend (`fs_ops`, `format_ops`, `watcher`, `config`) with atomic UTF-8 read/write, BOM/LF/CRLF preservation, binary & size guardrails, OS Trash deletion, `.gitignore`-aware search, and JSON/YAML/TOML validation & formatting.
- Left File Tree + Right Editor/Split/Preview UI with Markdown, sandboxed HTML/CSS, and structured JSON/YAML/TOML tree previews.
- Single-file open support via **Open File** UI buttons (`Toolbar`, Welcome screen, empty sidebar), `Ctrl/Cmd+O`, OS drag-and-drop onto the window, and CLI / OS "Open With" startup arguments.
- Bilingual UI (`en` / `zh-TW`), dark/light themes, cross-platform keyboard shortcuts, and GitHub Actions CI & 3-OS release workflows.
