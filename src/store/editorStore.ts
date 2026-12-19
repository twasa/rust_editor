import { create } from "zustand";
import { isTauriRuntime, tauriApi } from "../api/tauri";
import type {
  AppSettings,
  DirEntryInfo,
  EditorLanguage,
  LineEnding,
  OpenTab,
  ViewMode,
} from "../types";
import { detectLanguage, supportsPreview } from "../utils/language";
import { t } from "../i18n/translations";

export interface ToastMessage {
  id: number;
  message: string;
  type: "info" | "success" | "error";
}

interface EditorState {
  workspaceRoot: string | null;
  sidebarOpen: boolean;
  expandedDirs: Record<string, boolean>;
  dirCache: Record<string, DirEntryInfo[]>;
  selectedTreePath: string | null;

  tabs: OpenTab[];
  activeTabId: string | null;
  viewMode: ViewMode;

  settings: AppSettings;
  toast: ToastMessage | null;

  initApp: () => Promise<void>;
  setSidebarOpen: (open: boolean) => void;
  setViewMode: (mode: ViewMode) => void;
  showToast: (message: string, type?: ToastMessage["type"]) => void;
  clearToast: () => void;

  openWorkspace: (dirPath?: string) => Promise<void>;
  refreshDir: (dirPath: string) => Promise<void>;
  refreshAllExpanded: () => Promise<void>;
  toggleDir: (dirPath: string) => Promise<void>;
  setSelectedTreePath: (path: string | null) => void;

  openFile: (filePath?: string) => Promise<void>;
  createNewTab: (fileName?: string, initialContent?: string) => void;
  setActiveTab: (id: string) => void;
  updateTabContent: (id: string, content: string) => void;
  setTabLineEnding: (id: string, lineEnding: LineEnding) => void;
  toggleTabBom: (id: string) => void;
  setTabLanguage: (id: string, language: EditorLanguage) => void;
  saveActiveTab: () => Promise<boolean>;
  saveTabAs: (id: string) => Promise<boolean>;
  closeTab: (id: string, force?: boolean) => void;
  reloadTab: (id: string) => Promise<void>;
  dismissExternalChange: (id: string) => void;
  markExternalChanged: (changedPaths: string[]) => void;

  formatActiveTab: () => Promise<void>;
  createFsEntry: (parentDir: string, name: string, isDir: boolean) => Promise<void>;
  renameFsEntry: (path: string, newName: string) => Promise<void>;
  deleteFsEntry: (path: string) => Promise<void>;
  revealInOs: (path: string) => Promise<void>;

  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  language: "zh-TW",
  fontSize: 14,
  wordWrap: true,
  showHidden: false,
  maxFileSizeMb: 10,
  sidebarWidth: 260,
  recentFolders: [],
};

let untitledCounter = 1;
let toastCounter = 1;

function parentDirOf(filePath: string): string {
  const normalized = filePath.replace(/\\/g, "/");
  const idx = normalized.lastIndexOf("/");
  if (idx <= 0) return filePath;
  return filePath.slice(0, idx);
}

export const useEditorStore = create<EditorState>((set, get) => ({
  workspaceRoot: null,
  sidebarOpen: true,
  expandedDirs: {},
  dirCache: {},
  selectedTreePath: null,

  tabs: [],
  activeTabId: null,
  viewMode: "split",

  settings: DEFAULT_SETTINGS,
  toast: null,

  initApp: async () => {
    if (!isTauriRuntime()) return;
    try {
      const loaded = await tauriApi.loadSettings();
      set({ settings: { ...DEFAULT_SETTINGS, ...loaded } });
    } catch {
      // Keep default settings
    }
  },

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setViewMode: (mode) => set({ viewMode: mode }),

  showToast: (message, type = "info") => {
    const id = ++toastCounter;
    set({ toast: { id, message, type } });
    setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 3200);
  },

  clearToast: () => set({ toast: null }),

  openWorkspace: async (dirPath) => {
    let target = dirPath;
    if (!target) {
      if (!isTauriRuntime()) return;
      target = (await tauriApi.pickFolder()) ?? undefined;
    }
    if (!target) return;

    try {
      const entries = await tauriApi.listDir(target, get().settings.showHidden);
      set({
        workspaceRoot: target,
        expandedDirs: { [target]: true },
        dirCache: { [target]: entries },
        selectedTreePath: target,
        sidebarOpen: true,
      });

      await tauriApi.watchWorkspace(target).catch(() => {});

      const recent = [
        target,
        ...get().settings.recentFolders.filter((f) => f !== target),
      ].slice(0, 8);
      await get().updateSettings({ recentFolders: recent });
    } catch (err) {
      get().showToast(String(err), "error");
    }
  },

  refreshDir: async (dirPath) => {
    if (!isTauriRuntime()) return;
    try {
      const entries = await tauriApi.listDir(dirPath, get().settings.showHidden);
      set((state) => ({
        dirCache: { ...state.dirCache, [dirPath]: entries },
      }));
    } catch (err) {
      get().showToast(String(err), "error");
    }
  },

  refreshAllExpanded: async () => {
    const { expandedDirs, refreshDir } = get();
    const dirs = Object.keys(expandedDirs).filter((d) => expandedDirs[d]);
    await Promise.all(dirs.map((d) => refreshDir(d)));
  },

  toggleDir: async (dirPath) => {
    const isExpanded = !!get().expandedDirs[dirPath];
    if (isExpanded) {
      set((state) => ({
        expandedDirs: { ...state.expandedDirs, [dirPath]: false },
      }));
      return;
    }
    set((state) => ({
      expandedDirs: { ...state.expandedDirs, [dirPath]: true },
    }));
    await get().refreshDir(dirPath);
  },

  setSelectedTreePath: (path) => set({ selectedTreePath: path }),

  openFile: async (filePath) => {
    let target = filePath;
    if (!target) {
      if (!isTauriRuntime()) return;
      target = (await tauriApi.pickFile()) ?? undefined;
    }
    if (!target) return;

    const existing = get().tabs.find((tab) => tab.path === target);
    if (existing) {
      set({ activeTabId: existing.id });
      return;
    }

    try {
      const maxBytes = get().settings.maxFileSizeMb * 1024 * 1024;
      const payload = await tauriApi.readTextFile(target, maxBytes);
      const language = detectLanguage(payload.name);
      const newTab: OpenTab = {
        id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        path: payload.path,
        name: payload.name,
        content: payload.content,
        savedContent: payload.content,
        language,
        lineEnding: payload.lineEnding,
        hasBom: payload.hasBom,
        modifiedMs: payload.modifiedMs,
        isDirty: false,
        externalModified: false,
      };
      set((state) => ({
        tabs: [...state.tabs, newTab],
        activeTabId: newTab.id,
        viewMode: supportsPreview(language) ? state.viewMode : "editor",
      }));
    } catch (err) {
      get().showToast(String(err), "error");
    }
  },

  createNewTab: (fileName, initialContent = "") => {
    const name = fileName ?? `${t(get().settings.language, "untitled")}-${untitledCounter++}.md`;
    const language = detectLanguage(name);
    const newTab: OpenTab = {
      id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      path: null,
      name,
      content: initialContent,
      savedContent: initialContent,
      language,
      lineEnding: "lf",
      hasBom: false,
      modifiedMs: Date.now(),
      isDirty: initialContent.length > 0,
      externalModified: false,
    };
    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
    }));
  },

  setActiveTab: (id) => set({ activeTabId: id }),

  updateTabContent: (id, content) =>
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === id
          ? { ...tab, content, isDirty: content !== tab.savedContent }
          : tab,
      ),
    })),

  setTabLineEnding: (id, lineEnding) =>
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === id ? { ...tab, lineEnding, isDirty: true } : tab,
      ),
    })),

  toggleTabBom: (id) =>
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === id ? { ...tab, hasBom: !tab.hasBom, isDirty: true } : tab,
      ),
    })),

  setTabLanguage: (id, language) =>
    set((state) => ({
      tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, language } : tab)),
    })),

  saveActiveTab: async () => {
    const { tabs, activeTabId } = get();
    const tab = tabs.find((item) => item.id === activeTabId);
    if (!tab) return false;
    if (!tab.path) {
      return get().saveTabAs(tab.id);
    }
    if (!isTauriRuntime()) return false;
    try {
      const modifiedMs = await tauriApi.writeTextFile(
        tab.path,
        tab.content,
        tab.lineEnding,
        tab.hasBom,
      );
      set((state) => ({
        tabs: state.tabs.map((item) =>
          item.id === tab.id
            ? {
                ...item,
                savedContent: item.content,
                isDirty: false,
                modifiedMs,
                externalModified: false,
              }
            : item,
        ),
      }));
      get().showToast(
        t(get().settings.language, "savedToast", { name: tab.name }),
        "success",
      );
      return true;
    } catch (err) {
      get().showToast(String(err), "error");
      return false;
    }
  },

  saveTabAs: async (id) => {
    const tab = get().tabs.find((item) => item.id === id);
    if (!tab || !isTauriRuntime()) return false;
    const chosen = await tauriApi.saveFileDialog(tab.name);
    if (!chosen) return false;

    try {
      const modifiedMs = await tauriApi.writeTextFile(
        chosen,
        tab.content,
        tab.lineEnding,
        tab.hasBom,
      );
      const name = chosen.replace(/\\/g, "/").split("/").pop() ?? tab.name;
      const language = detectLanguage(name);
      set((state) => ({
        tabs: state.tabs.map((item) =>
          item.id === id
            ? {
                ...item,
                path: chosen,
                name,
                language,
                savedContent: item.content,
                isDirty: false,
                modifiedMs,
                externalModified: false,
              }
            : item,
        ),
      }));
      get().showToast(
        t(get().settings.language, "savedToast", { name }),
        "success",
      );
      if (get().workspaceRoot) {
        await get().refreshAllExpanded();
      }
      return true;
    } catch (err) {
      get().showToast(String(err), "error");
      return false;
    }
  },

  closeTab: (id, force = false) => {
    const tab = get().tabs.find((item) => item.id === id);
    if (!tab) return;
    if (!force && tab.isDirty) {
      const ok = window.confirm(
        t(get().settings.language, "confirmCloseDirty", { name: tab.name }),
      );
      if (!ok) return;
    }
    set((state) => {
      const idx = state.tabs.findIndex((item) => item.id === id);
      const nextTabs = state.tabs.filter((item) => item.id !== id);
      let nextActive = state.activeTabId;
      if (state.activeTabId === id) {
        nextActive =
          nextTabs[Math.min(idx, nextTabs.length - 1)]?.id ?? null;
      }
      return { tabs: nextTabs, activeTabId: nextActive };
    });
  },

  reloadTab: async (id) => {
    const tab = get().tabs.find((item) => item.id === id);
    if (!tab?.path || !isTauriRuntime()) return;
    try {
      const maxBytes = get().settings.maxFileSizeMb * 1024 * 1024;
      const payload = await tauriApi.readTextFile(tab.path, maxBytes);
      set((state) => ({
        tabs: state.tabs.map((item) =>
          item.id === id
            ? {
                ...item,
                content: payload.content,
                savedContent: payload.content,
                lineEnding: payload.lineEnding,
                hasBom: payload.hasBom,
                modifiedMs: payload.modifiedMs,
                isDirty: false,
                externalModified: false,
              }
            : item,
        ),
      }));
    } catch (err) {
      get().showToast(String(err), "error");
    }
  },

  dismissExternalChange: (id) =>
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === id ? { ...tab, externalModified: false } : tab,
      ),
    })),

  markExternalChanged: (changedPaths) => {
    const normalizedSet = new Set(
      changedPaths.map((p) => p.replace(/\\/g, "/").toLowerCase()),
    );
    set((state) => ({
      tabs: state.tabs.map((tab) => {
        if (!tab.path) return tab;
        const norm = tab.path.replace(/\\/g, "/").toLowerCase();
        if (normalizedSet.has(norm)) {
          return { ...tab, externalModified: true };
        }
        return tab;
      }),
    }));
  },

  formatActiveTab: async () => {
    const tab = get().tabs.find((item) => item.id === get().activeTabId);
    if (!tab || !isTauriRuntime()) return;
    try {
      const res = await tauriApi.validateAndFormat(tab.language, tab.content);
      if (res.valid && res.formatted !== null) {
        get().updateTabContent(tab.id, res.formatted);
        get().showToast(
          t(get().settings.language, "formattedToast", { name: tab.name }),
          "success",
        );
      } else if (res.errorMessage) {
        get().showToast(res.errorMessage, "error");
      }
    } catch (err) {
      get().showToast(String(err), "error");
    }
  },

  createFsEntry: async (parentDir, name, isDir) => {
    if (!isTauriRuntime()) return;
    try {
      const created = await tauriApi.createEntry(parentDir, name, isDir);
      await get().refreshDir(parentDir);
      if (!isDir) {
        await get().openFile(created.path);
      }
    } catch (err) {
      get().showToast(String(err), "error");
    }
  },

  renameFsEntry: async (path, newName) => {
    if (!isTauriRuntime()) return;
    try {
      const renamed = await tauriApi.renameEntry(path, newName);
      set((state) => ({
        tabs: state.tabs.map((tab) =>
          tab.path === path
            ? {
                ...tab,
                path: renamed.path,
                name: renamed.name,
                language: detectLanguage(renamed.name),
              }
            : tab,
        ),
      }));
      await get().refreshDir(parentDirOf(path));
    } catch (err) {
      get().showToast(String(err), "error");
    }
  },

  deleteFsEntry: async (path) => {
    if (!isTauriRuntime()) return;
    try {
      await tauriApi.deleteToTrash(path);
      const openTab = get().tabs.find((tItem) => tItem.path === path);
      if (openTab) {
        get().closeTab(openTab.id, true);
      }
      await get().refreshDir(parentDirOf(path));
    } catch (err) {
      get().showToast(String(err), "error");
    }
  },

  revealInOs: async (path) => {
    if (!isTauriRuntime()) return;
    try {
      await tauriApi.revealInOs(path);
    } catch (err) {
      get().showToast(String(err), "error");
    }
  },

  updateSettings: async (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    if (patch.showHidden !== undefined) {
      await get().refreshAllExpanded();
    }
    if (isTauriRuntime()) {
      await tauriApi.saveSettings(next).catch(() => {});
    }
  },
}));
