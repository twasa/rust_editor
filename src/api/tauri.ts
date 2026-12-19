import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import type {
  AppSettings,
  DirEntryInfo,
  FormatResult,
  FsChangedEvent,
  LineEnding,
  SearchMatch,
  StartupTarget,
  TextFilePayload,
} from "../types";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export const tauriApi = {
  listDir: (path: string, showHidden: boolean) =>
    invoke<DirEntryInfo[]>("list_dir", { path, showHidden }),

  readTextFile: (path: string, maxBytes?: number) =>
    invoke<TextFilePayload>("read_text_file", { path, maxBytes }),

  writeTextFile: (
    path: string,
    content: string,
    lineEnding: LineEnding,
    withBom: boolean,
  ) => invoke<number>("write_text_file", { path, content, lineEnding, withBom }),

  createEntry: (parent: string, name: string, isDir: boolean) =>
    invoke<DirEntryInfo>("create_entry", { parent, name, isDir }),

  renameEntry: (path: string, newName: string) =>
    invoke<DirEntryInfo>("rename_entry", { path, newName }),

  deleteToTrash: (path: string) => invoke<void>("delete_to_trash", { path }),

  searchFiles: (root: string, query: string, maxResults = 100) =>
    invoke<SearchMatch[]>("search_files", { root, query, maxResults }),

  readLocalAsset: (baseFile: string, relPath: string) =>
    invoke<string>("read_local_asset", { baseFile, relPath }),

  validateAndFormat: (format: string, content: string) =>
    invoke<FormatResult>("validate_and_format", { format, content }),

  pickFolder: () => invoke<string | null>("pick_folder"),

  pickFile: () => invoke<string | null>("pick_file"),

  saveFileDialog: (defaultName?: string) =>
    invoke<string | null>("save_file_dialog", { defaultName }),

  revealInOs: (path: string) => invoke<void>("reveal_in_os", { path }),

  watchWorkspace: (dir: string) => invoke<void>("watch_workspace", { dir }),

  loadSettings: () => invoke<AppSettings>("load_settings"),

  saveSettings: (settings: AppSettings) =>
    invoke<void>("save_settings", { settings }),

  getStartupPaths: () => invoke<StartupTarget[]>("get_startup_paths"),

  isDir: (path: string) => invoke<boolean>("is_dir", { path }),

  onFsChanged: (handler: (event: FsChangedEvent) => void): Promise<UnlistenFn> =>
    listen<FsChangedEvent>("fs:changed", (e) => handler(e.payload)),

  onDragDrop: (
    onDrop: (paths: string[]) => void,
    onHoverChange?: (hovering: boolean) => void,
  ): Promise<UnlistenFn> =>
    getCurrentWebview().onDragDropEvent((event) => {
      if (event.payload.type === "over" || event.payload.type === "enter") {
        onHoverChange?.(true);
      } else if (event.payload.type === "drop") {
        onHoverChange?.(false);
        onDrop(event.payload.paths);
      } else {
        onHoverChange?.(false);
      }
    }),
};
