> 🌐 **English** | [繁體中文](README.zh-TW.md)

# Rust Editor

A lightweight, cross-platform UTF-8 text editor with a built-in Rust file tree and live preview, built with **Rust**, **Tauri 2.x**, **React 18**, **TypeScript**, **Tailwind CSS**, and **CodeMirror 6** for Windows, macOS, and Linux.

## Key Features

- **Left File Tree + Single-File Open**: Browse local workspaces with lazy-loaded directory trees, `.gitignore`-aware quick file search (`Ctrl/Cmd+P`), live OS filesystem watching (`notify`), inline rename, and safe OS Trash deletion (`trash`). You can also open standalone single files directly via the **Open File** button (`Ctrl/Cmd+O`), drag-and-drop onto the window, or CLI / OS "Open With" arguments (`rust-editor path/to/file.md`).
- **UTF-8 Fidelity & Safe Atomic Writes**: Preserves original `LF` / `CRLF` line endings and UTF-8 BOM status, rejects binary files and invalid UTF-8 fail-fast, enforces a configurable file-size guardrail (default 10 MB), and writes atomically via sibling temp files.
- **Multi-Format Syntax Highlighting & Live Preview**:
  - **Markdown (`.md`)**: GFM rendering with DOMPurify XSS sanitization.
  - **HTML & CSS (`.html`, `.css`)**: Offline sandboxed `<iframe sandbox="allow-scripts">` preview with strict CSP and path-traversal-guarded local relative CSS inlining.
  - **JSON / YAML / TOML (`.json`, `.yaml`, `.yml`, `.toml`)**: Rust-powered validation with line/column diagnostics, one-click Pretty Print (`Shift+Alt+F`), and collapsible Tree View.
  - **Plain Text (`.txt`)**: Fast, distraction-free editing.
- **Cross-Platform & Portable-Ready**: Supports Windows, macOS, and Linux with bilingual UI (`en` / `zh-TW`), dark/light themes, and explicit Portable mode (`portable.flag` or `RE_PORTABLE=1`).

## Keyboard Shortcuts

| Action | Windows / Linux | macOS |
| :--- | :--- | :--- |
| Save | `Ctrl+S` | `Cmd+S` |
| New File | `Ctrl+N` | `Cmd+N` |
| Open File | `Ctrl+O` | `Cmd+O` |
| Close Tab | `Ctrl+W` | `Cmd+W` |
| Toggle Sidebar | `Ctrl+B` | `Cmd+B` |
| Quick File Search | `Ctrl+P` | `Cmd+P` |
| Format JSON / YAML / TOML | `Shift+Alt+F` | `Shift+Alt+F` |
| Find / Replace in Editor | `Ctrl+F` | `Cmd+F` |

## Development

```bash
# Install frontend dependencies
npm install

# Run frontend unit & component tests
npm test

# Run Rust backend unit tests
cargo test --manifest-path src-tauri/Cargo.toml

# Launch Tauri desktop app in dev mode
npm run tauri dev

# Build production installer/package
npm run tauri build
```

## License

MIT
