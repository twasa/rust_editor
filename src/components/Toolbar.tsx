import React from "react";
import {
  PanelLeft,
  FolderOpen,
  FileUp,
  FilePlus,
  Save,
  Sparkles,
  Code2,
  Columns2,
  Eye,
  WrapText,
  Sun,
  Moon,
  Languages,
} from "lucide-react";
import { useEditorStore } from "../store/editorStore";
import { supportsFormatting, supportsPreview } from "../utils/language";
import { t } from "../i18n/translations";

export const Toolbar: React.FC = () => {
  const {
    sidebarOpen,
    setSidebarOpen,
    openWorkspace,
    openFile,
    createNewTab,
    saveActiveTab,
    formatActiveTab,
    viewMode,
    setViewMode,
    tabs,
    activeTabId,
    settings,
    updateSettings,
  } = useEditorStore();

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? null;
  const locale = settings.language;
  const canPreview = activeTab ? supportsPreview(activeTab.language) : false;
  const canFormat = activeTab ? supportsFormatting(activeTab.language) : false;
  const isDark = settings.theme !== "light";

  return (
    <header className="h-11 shrink-0 flex items-center justify-between px-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200">
      {/* Left actions */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          title={t(locale, "toggleSidebar")}
          className={`p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 ${
            sidebarOpen ? "text-blue-600 dark:text-blue-400" : ""
          }`}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => openWorkspace()}
          title={t(locale, "openFolder")}
          className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded hover:bg-slate-200 dark:hover:bg-slate-800"
        >
          <FolderOpen className="w-4 h-4 text-amber-500" />
          <span className="hidden sm:inline">{t(locale, "openFolder")}</span>
        </button>

        <button
          type="button"
          onClick={() => openFile()}
          title={`${t(locale, "openFile")} (Ctrl+O)`}
          className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded hover:bg-slate-200 dark:hover:bg-slate-800"
        >
          <FileUp className="w-4 h-4 text-sky-500" />
          <span className="hidden sm:inline">{t(locale, "openFile")}</span>
        </button>

        <button
          type="button"
          onClick={() => createNewTab()}
          title={`${t(locale, "newFile")} (Ctrl+N)`}
          className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded hover:bg-slate-200 dark:hover:bg-slate-800"
        >
          <FilePlus className="w-4 h-4 text-emerald-500" />
          <span className="hidden md:inline">{t(locale, "newFile")}</span>
        </button>

        <div className="w-px h-5 bg-slate-200 dark:bg-slate-800 mx-1" />

        <button
          type="button"
          disabled={!activeTab}
          onClick={() => saveActiveTab()}
          title={`${t(locale, "save")} (Ctrl+S)`}
          className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40"
        >
          <Save className="w-4 h-4" />
          <span className="hidden md:inline">{t(locale, "save")}</span>
        </button>

        {canFormat && (
          <button
            type="button"
            onClick={() => formatActiveTab()}
            title={`${t(locale, "format")} (Shift+Alt+F)`}
            className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-indigo-600 dark:text-indigo-400"
          >
            <Sparkles className="w-4 h-4" />
            <span className="hidden md:inline">{t(locale, "format")}</span>
          </button>
        )}
      </div>

      {/* Center view mode toggle */}
      {activeTab && (
        <div className="flex items-center bg-slate-200/70 dark:bg-slate-800 rounded-md p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode("editor")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded ${
              viewMode === "editor"
                ? "bg-white dark:bg-slate-700 shadow-sm font-medium text-slate-900 dark:text-white"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t(locale, "viewEditor")}</span>
          </button>

          <button
            type="button"
            disabled={!canPreview}
            onClick={() => setViewMode("split")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded disabled:opacity-35 ${
              viewMode === "split"
                ? "bg-white dark:bg-slate-700 shadow-sm font-medium text-slate-900 dark:text-white"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t(locale, "viewSplit")}</span>
          </button>

          <button
            type="button"
            disabled={!canPreview}
            onClick={() => setViewMode("preview")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded disabled:opacity-35 ${
              viewMode === "preview"
                ? "bg-white dark:bg-slate-700 shadow-sm font-medium text-slate-900 dark:text-white"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t(locale, "viewPreview")}</span>
          </button>
        </div>
      )}

      {/* Right preferences */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => updateSettings({ wordWrap: !settings.wordWrap })}
          title={t(locale, "toggleWrap")}
          className={`p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 ${
            settings.wordWrap ? "text-blue-600 dark:text-blue-400" : ""
          }`}
        >
          <WrapText className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            updateSettings({ theme: isDark ? "light" : "dark" })
          }
          title={t(locale, "toggleTheme")}
          className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() =>
            updateSettings({ language: locale === "zh-TW" ? "en" : "zh-TW" })
          }
          title="Switch Language"
          className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded hover:bg-slate-200 dark:hover:bg-slate-800"
        >
          <Languages className="w-3.5 h-3.5" />
          <span>{t(locale, "switchLang")}</span>
        </button>
      </div>
    </header>
  );
};
