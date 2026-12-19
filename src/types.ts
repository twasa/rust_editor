export type LineEnding = "lf" | "crlf";

export type EditorLanguage =
  | "markdown"
  | "json"
  | "yaml"
  | "toml"
  | "html"
  | "css"
  | "plaintext";

export type ViewMode = "editor" | "split" | "preview";

export interface DirEntryInfo {
  name: string;
  path: string;
  isDir: boolean;
  isSymlink: boolean;
  size: number;
  modifiedMs: number;
  extension: string | null;
}

export interface TextFilePayload {
  path: string;
  name: string;
  content: string;
  lineEnding: LineEnding;
  hasBom: boolean;
  sizeBytes: number;
  modifiedMs: number;
}

export interface SearchMatch {
  name: string;
  path: string;
  relativePath: string;
  isDir: boolean;
}

export interface FormatResult {
  valid: boolean;
  formatted: string | null;
  parsedJson: unknown;
  errorMessage: string | null;
  errorLine: number | null;
  errorColumn: number | null;
}

export interface AppSettings {
  theme: "dark" | "light" | "system";
  language: "zh-TW" | "en";
  fontSize: number;
  wordWrap: boolean;
  showHidden: boolean;
  maxFileSizeMb: number;
  sidebarWidth: number;
  recentFolders: string[];
}

export interface OpenTab {
  id: string;
  path: string | null;
  name: string;
  content: string;
  savedContent: string;
  language: EditorLanguage;
  lineEnding: LineEnding;
  hasBom: boolean;
  modifiedMs: number;
  isDirty: boolean;
  externalModified: boolean;
}

export interface FsChangedEvent {
  paths: string[];
  kind: string;
}

export interface StartupTarget {
  path: string;
  isDir: boolean;
}
