import React from "react";
import { X, FileCode2, FileText } from "lucide-react";
import { useEditorStore } from "../store/editorStore";

export const TabBar: React.FC = () => {
  const { tabs, activeTabId, setActiveTab, closeTab } = useEditorStore();

  if (tabs.length === 0) return null;

  return (
    <div
      role="tablist"
      className="h-9 shrink-0 flex items-center overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/90"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTabId;
        return (
          <div
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => setActiveTab(tab.id)}
            className={`group flex items-center gap-2 h-full px-3 text-xs border-r border-slate-200 dark:border-slate-800 cursor-pointer shrink-0 max-w-[220px] ${
              isActive
                ? "bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium border-t-2 border-t-blue-500"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60"
            }`}
          >
            {tab.language === "plaintext" ? (
              <FileText className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            ) : (
              <FileCode2 className="w-3.5 h-3.5 shrink-0 text-blue-500" />
            )}
            <span className="truncate" title={tab.path ?? tab.name}>
              {tab.name}
            </span>
            {tab.isDirty && (
              <span
                className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
                title="Unsaved changes"
              />
            )}
            <button
              type="button"
              aria-label={`Close ${tab.name}`}
              onClick={(e) => {
                e.stopPropagation();
                closeTab(tab.id);
              }}
              className="p-0.5 rounded opacity-60 group-hover:opacity-100 hover:bg-slate-300/70 dark:hover:bg-slate-700"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
