import React, { useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  FileCode2,
  FileText,
  FilePlus,
  FolderPlus,
  RefreshCw,
  Eye,
  EyeOff,
  Search,
  Pencil,
  Trash2,
  ExternalLink,
  X,
} from "lucide-react";
import { useEditorStore } from "../store/editorStore";
import { isTauriRuntime, tauriApi } from "../api/tauri";
import type { DirEntryInfo, SearchMatch } from "../types";
import { detectLanguage } from "../utils/language";
import { t } from "../i18n/translations";

interface TreeNodeProps {
  entry: DirEntryInfo;
  depth: number;
}

const TreeNode: React.FC<TreeNodeProps> = ({ entry, depth }) => {
  const {
    expandedDirs,
    dirCache,
    selectedTreePath,
    setSelectedTreePath,
    toggleDir,
    openFile,
    renameFsEntry,
    deleteFsEntry,
    revealInOs,
    settings,
  } = useEditorStore();

  const isExpanded = !!expandedDirs[entry.path];
  const isSelected = selectedTreePath === entry.path;
  const children = dirCache[entry.path] ?? [];
  const locale = settings.language;

  const handleClick = () => {
    setSelectedTreePath(entry.path);
    if (entry.isDir) {
      void toggleDir(entry.path);
    } else {
      void openFile(entry.path);
    }
  };

  const handleRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = window.prompt(t(locale, "renamePrompt"), entry.name);
    if (next && next.trim() && next.trim() !== entry.name) {
      void renameFsEntry(entry.path, next.trim());
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = window.confirm(
      t(locale, "confirmDelete", { name: entry.name }),
    );
    if (ok) {
      void deleteFsEntry(entry.path);
    }
  };

  const handleReveal = (e: React.MouseEvent) => {
    e.stopPropagation();
    void revealInOs(entry.path);
  };

  const lang = entry.isDir ? "plaintext" : detectLanguage(entry.name);

  return (
    <div>
      <div
        onClick={handleClick}
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
        className={`group flex items-center justify-between pr-2 py-1 text-xs cursor-pointer rounded-sm ${
          isSelected
            ? "bg-blue-500/15 text-blue-700 dark:text-blue-300 font-medium"
            : "text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70"
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {entry.isDir ? (
            <>
              {isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              )}
              {isExpanded ? (
                <FolderOpen className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              ) : (
                <Folder className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              )}
            </>
          ) : (
            <>
              <span className="w-3.5 shrink-0" />
              {lang === "plaintext" ? (
                <FileText className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              ) : (
                <FileCode2 className="w-3.5 h-3.5 shrink-0 text-sky-500" />
              )}
            </>
          )}
          <span className="truncate" title={entry.path}>
            {entry.name}
          </span>
        </div>

        <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={handleRename}
            title={t(locale, "rename")}
            className="p-0.5 rounded hover:bg-slate-300 dark:hover:bg-slate-700"
          >
            <Pencil className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleReveal}
            title={t(locale, "revealInOs")}
            className="p-0.5 rounded hover:bg-slate-300 dark:hover:bg-slate-700"
          >
            <ExternalLink className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleDelete}
            title={t(locale, "deleteToTrash")}
            className="p-0.5 rounded text-rose-500 hover:bg-rose-500/15"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {entry.isDir && isExpanded && (
        <div>
          {children.map((child) => (
            <TreeNode key={child.path} entry={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
};

interface FileTreeProps {
  searchInputRef?: React.RefObject<HTMLInputElement>;
}

export const FileTree: React.FC<FileTreeProps> = ({ searchInputRef }) => {
  const {
    workspaceRoot,
    dirCache,
    selectedTreePath,
    openWorkspace,
    refreshAllExpanded,
    createFsEntry,
    openFile,
    settings,
    updateSettings,
  } = useEditorStore();

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchMatch[]>([]);
  const localRef = useRef<HTMLInputElement>(null);
  const inputRef = searchInputRef ?? localRef;
  const locale = settings.language;

  useEffect(() => {
    if (!workspaceRoot || !query.trim() || !isTauriRuntime()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      void tauriApi
        .searchFiles(workspaceRoot, query.trim(), 80)
        .then(setSearchResults)
        .catch(() => setSearchResults([]));
    }, 150);
    return () => clearTimeout(timer);
  }, [workspaceRoot, query]);

  const rootName = workspaceRoot
    ? workspaceRoot.replace(/\\/g, "/").split("/").filter(Boolean).pop() ?? workspaceRoot
    : null;

  const targetCreateDir = () => {
    if (!workspaceRoot) return null;
    if (!selectedTreePath) return workspaceRoot;
    if (selectedTreePath in dirCache) return selectedTreePath;
    const normalized = selectedTreePath.replace(/\\/g, "/");
    const idx = normalized.lastIndexOf("/");
    return idx > 0 ? selectedTreePath.slice(0, idx) : workspaceRoot;
  };

  const handleCreate = (isDir: boolean) => {
    const parent = targetCreateDir();
    if (!parent) return;
    const name = window.prompt(t(locale, "enterNamePrompt"));
    if (name && name.trim()) {
      void createFsEntry(parent, name.trim(), isDir);
    }
  };

  const rootEntries = workspaceRoot ? dirCache[workspaceRoot] ?? [] : [];

  return (
    <aside
      style={{ width: `${settings.sidebarWidth}px` }}
      className="shrink-0 flex flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 overflow-hidden"
    >
      {/* Header */}
      <div className="h-9 shrink-0 flex items-center justify-between px-2.5 border-b border-slate-200 dark:border-slate-800">
        <span
          className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 truncate"
          title={workspaceRoot ?? undefined}
        >
          {rootName ?? t(locale, "noWorkspace")}
        </span>

        {workspaceRoot && (
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => handleCreate(false)}
              title={t(locale, "newFile")}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
            >
              <FilePlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleCreate(true)}
              title={t(locale, "newFolder")}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                updateSettings({ showHidden: !settings.showHidden })
              }
              title={t(locale, "toggleHidden")}
              className={`p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 ${
                settings.showHidden
                  ? "text-blue-500"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {settings.showHidden ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => refreshAllExpanded()}
              title={t(locale, "refresh")}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Quick Search */}
      {workspaceRoot && (
        <div className="p-2 border-b border-slate-200 dark:border-slate-800">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 absolute left-2 text-slate-400 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(locale, "searchPlaceholder")}
              className="w-full pl-7 pr-6 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto py-1">
        {!workspaceRoot ? (
          <div className="p-4 text-center space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {t(locale, "noWorkspaceHint")}
            </p>
            <div className="flex flex-col gap-2 items-center">
              <button
                type="button"
                onClick={() => openWorkspace()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                {t(locale, "openFolder")}
              </button>
              <button
                type="button"
                onClick={() => openFile()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <FileText className="w-3.5 h-3.5" />
                {t(locale, "openFile")}
              </button>
            </div>
          </div>
        ) : query.trim() ? (
          <div className="px-1 space-y-0.5">
            {searchResults.map((hit) => (
              <button
                key={hit.path}
                type="button"
                onClick={() => {
                  if (!hit.isDir) {
                    void openFile(hit.path);
                    setQuery("");
                  }
                }}
                className="w-full text-left px-2 py-1 rounded text-xs hover:bg-slate-200 dark:hover:bg-slate-800 flex flex-col"
              >
                <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                  {hit.name}
                </span>
                <span className="text-[10px] text-slate-400 truncate">
                  {hit.relativePath}
                </span>
              </button>
            ))}
          </div>
        ) : (
          rootEntries.map((entry) => (
            <TreeNode key={entry.path} entry={entry} depth={0} />
          ))
        )}
      </div>
    </aside>
  );
};
