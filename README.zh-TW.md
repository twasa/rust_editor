> 🌐 [English](README.md) | **繁體中文**

# Rust Editor

一款以 **Rust**、**Tauri 2.x**、**React 18**、**TypeScript**、**Tailwind CSS** 與 **CodeMirror 6** 打造的輕量化跨平台 UTF-8 文字編輯器，內建左側目錄樹與右側即時預覽，支援 Windows、macOS 與 Linux。

## 核心特色

- **左側目錄樹 + 單一檔案開啟**：支援延遲載入目錄樹、`.gitignore` 感知快速搜尋（`Ctrl/Cmd+P`）、系統檔案變動即時監聽（`notify`）、就地重新命名與安全移至系統資源回收筒（`trash`）；亦可不開啟資料夾，直接透過 **開啟檔案** 按鈕（`Ctrl/Cmd+O`）、拖放檔案至視窗或命令列／系統「開啟檔案」參數（`rust-editor path/to/file.md`）開啟單一檔案。
- **UTF-8 保真與原子寫入**：完整保留原始 `LF` / `CRLF` 換行符號與 BOM 狀態；遇二進位檔、非法 UTF-8 或超過上限的大檔（預設 10 MB）即時防護不卡頓；存檔採同目錄暫存檔原子取代。
- **多格式語法高亮與即時預覽**：
  - **Markdown（`.md`）**：支援 GFM 表格與清單，並經 DOMPurify 淨化防範 XSS。
  - **HTML / CSS（`.html`, `.css`）**：離線沙盒 `<iframe sandbox="allow-scripts">` 渲染，搭配嚴格 CSP 與防路徑穿越的同目錄相對 CSS 自動載入。
  - **JSON / YAML / TOML（`.json`, `.yaml`, `.yml`, `.toml`）**：Rust 後端即時語法驗證（含行列錯誤定位）、一鍵格式化（`Shift+Alt+F`）與可折疊樹狀預覽。
  - **純文字（`.txt`）**：輕量流暢編輯。
- **跨三大系統與可攜模式**：支援 Windows、macOS、Linux，內建繁體中文／英文切換、亮暗主題，以及可攜模式（於執行檔旁放置 `portable.flag` 或設定 `RE_PORTABLE=1`）。

## 常用快捷鍵

| 功能 | Windows / Linux | macOS |
| :--- | :--- | :--- |
| 儲存檔案 | `Ctrl+S` | `Cmd+S` |
| 新增檔案 | `Ctrl+N` | `Cmd+N` |
| 開啟檔案 | `Ctrl+O` | `Cmd+O` |
| 關閉分頁 | `Ctrl+W` | `Cmd+W` |
| 切換左側目錄樹 | `Ctrl+B` | `Cmd+B` |
| 快速搜尋檔案 | `Ctrl+P` | `Cmd+P` |
| 格式化 JSON / YAML / TOML | `Shift+Alt+F` | `Shift+Alt+F` |
| 編輯器內搜尋／取代 | `Ctrl+F` | `Cmd+F` |

## 本機開發

```bash
# 安裝前端依賴
npm install

# 執行前端單元與元件測試
npm test

# 執行 Rust 後端單元測試
cargo test --manifest-path src-tauri/Cargo.toml

# 啟動 Tauri 桌面開發模式
npm run tauri dev

# 建置正式發佈版
npm run tauri build
```

## 授權條款

MIT
