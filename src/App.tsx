import React, { useEffect, useRef, useState } from "react";
import { FolderOpen, FileUp, FilePlus, FileText, AlertCircle } from "lucide-react";
import { useEditorStore } from "./store/editorStore";
import { isTauriRuntime, tauriApi } from "./api/tauri";
import { Toolbar } from "./components/Toolbar";
import { FileTree } from "./components/FileTree";
import { TabBar } from "./components/TabBar";
import { CodeEditor } from "./components/CodeEditor";
import { PreviewPane } from "./components/PreviewPane";
import { StatusBar } from "./components/StatusBar";
import { supportsPreview } from "./utils/language";
import { t } from "./i18n/translations";

export const App: React.FC = () => {
  const {
    initApp,
    sidebarOpen,
    setSidebarOpen,
    tabs,
    activeTabId,
    viewMode,
    settings,
    toast,
    openWorkspace,
    openFile,
    createNewTab,
    updateTabContent,
    saveActiveTab,
    closeTab,
    formatActiveTab,
    reloadTab,
    dismissExternalChange,
    markExternalChanged,
    refreshAllExpanded,
  } = useEditorStore();

  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isDragHovering, setIsDragHovering] = useState(false);
  const activeTab = tabs.find((item) => item.id === activeTabId) ?? null;
  const locale = settings.language;
  const isDark = settings.theme !== "light";

  useEffect(() => {
    void initApp();
  }, [initApp]);

  // Open single files or folder passed via CLI / OS "Open With"
  useEffect(() => {
    if (!isTauriRuntime()) return;
    void tauriApi
      .getStartupPaths()
      .then(async (targets) => {
        for (const target of targets) {
          if (target.isDir) {
            await openWorkspace(target.path);
          } else {
            await openFile(target.path);
          }
        }
      })
      .catch(() => {});
  }, [openWorkspace, openFile]);

  // Support dragging and dropping single/multiple files or a folder onto the window
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    void tauriApi
      .onDragDrop(
        async (paths) => {
          for (const p of paths) {
            const dir = await tauriApi.isDir(p).catch(() => false);
            if (dir) {
              await openWorkspace(p);
            } else {
              await openFile(p);
            }
          }
        },
        setIsDragHovering,
      )
      .then((fn) => {
        unlisten = fn;
      });
    return () => {
      unlisten?.();
    };
  }, [openWorkspace, openFile]);

  // Apply dark mode class on root element
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  // Listen to Rust filesystem watcher events
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;

    void tauriApi
      .onFsChanged((event) => {
        markExternalChanged(event.paths);
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          void refreshAllExpanded();
        }, 300);
      })
      .then((fn) => {
        unlisten = fn;
      });

    return () => {
      clearTimeout(refreshTimer);
      unlisten?.();
    };
  }, [markExternalChanged, refreshAllExpanded]);

  // Cross-platform keyboard shortcuts (Ctrl on Win/Linux, Cmd on macOS)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (key === "s") {
        e.preventDefault();
        void saveActiveTab();
      } else if (key === "n") {
        e.preventDefault();
        createNewTab();
      } else if (key === "o") {
        e.preventDefault();
        void openFile();
      } else if (key === "w" && activeTabId) {
        e.preventDefault();
        closeTab(activeTabId);
      } else if (key === "b") {
        e.preventDefault();
        setSidebarOpen(!sidebarOpen);
      } else if (key === "p") {
        e.preventDefault();
        setSidebarOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 30);
      } else if (e.shiftKey && e.altKey && key === "f") {
        e.preventDefault();
        void formatActiveTab();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    saveActiveTab,
    createNewTab,
    openFile,
    closeTab,
    activeTabId,
    sidebarOpen,
    setSidebarOpen,
    formatActiveTab,
  ]);

  const canPreview = activeTab ? supportsPreview(activeTab.language) : false;
  const showEditor = !activeTab || viewMode === "editor" || viewMode === "split" || !canPreview;
  const showPreview = !!activeTab && canPreview && (viewMode === "split" || viewMode === "preview");

  return (
    <div className="h-screen w-screen flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      <Toolbar />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {sidebarOpen && <FileTree searchInputRef={searchInputRef} />}

        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <TabBar />

          {activeTab?.externalModified && (
            <div className="px-3 py-1.5 text-xs flex items-center justify-between bg-amber-500/15 border-b border-amber-500/30 text-amber-800 dark:text-amber-200">
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{t(locale, "externalChanged")}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => reloadTab(activeTab.id)}
                  className="px-2 py-0.5 rounded bg-amber-600 text-white hover:bg-amber-700"
                >
                  {t(locale, "reload")}
                </button>
                <button
                  type="button"
                  onClick={() => dismissExternalChange(activeTab.id)}
                  className="px-2 py-0.5 rounded border border-amber-500/40 hover:bg-amber-500/10"
                >
                  {t(locale, "keepMine")}
                </button>
              </div>
            </div>
          )}

          {!activeTab ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                <FileText className="w-7 h-7" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h1 className="text-lg font-semibold">
                  {t(locale, "welcomeTitle")}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t(locale, "welcomeSubtitle")}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => openWorkspace()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <FolderOpen className="w-4 h-4" />
                  {t(locale, "openFolder")}
                </button>
                <button
                  type="button"
                  onClick={() => openFile()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-sky-600 hover:bg-sky-700 text-white"
                >
                  <FileUp className="w-4 h-4" />
                  {t(locale, "openFile")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    createNewTab(
                      "welcome.md",
                      "# Rust Editor\n\n- 支援 **UTF-8** 與繁體中文輸入\n- 支援 `Markdown`, `HTML`, `CSS`, `JSON`, `YAML`, `TOML`, `TXT`\n- 即時分割預覽與安全沙盒渲染\n",
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <FilePlus className="w-4 h-4" />
                  {t(locale, "newFile")}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex min-h-0 overflow-hidden">
              {showEditor && (
                <div
                  className={`min-w-0 h-full overflow-hidden ${
                    showPreview
                      ? "w-1/2 border-r border-slate-200 dark:border-slate-800"
                      : "w-full"
                  }`}
                >
                  <CodeEditor
                    tabId={activeTab.id}
                    content={activeTab.content}
                    language={activeTab.language}
                    isDark={isDark}
                    wordWrap={settings.wordWrap}
                    fontSize={settings.fontSize}
                    onChange={(val) => updateTabContent(activeTab.id, val)}
                  />
                </div>
              )}

              {showPreview && (
                <div
                  className={`min-w-0 h-full overflow-hidden ${
                    showEditor ? "w-1/2" : "w-full"
                  }`}
                >
                  <PreviewPane tab={activeTab} locale={locale} />
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <StatusBar />

      {isDragHovering && (
        <div className="fixed inset-0 z-50 bg-blue-600/15 backdrop-blur-[1px] border-2 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
          <div className="px-5 py-3 rounded-lg bg-slate-900/90 text-white text-sm font-medium shadow-xl">
            {t(locale, "dropToOpen")}
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-9 right-4 px-3.5 py-2 rounded-md shadow-lg text-xs font-medium z-50 ${
            toast.type === "error"
              ? "bg-rose-600 text-white"
              : toast.type === "success"
                ? "bg-emerald-600 text-white"
                : "bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900"
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default App;
