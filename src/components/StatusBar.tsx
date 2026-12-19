import React from "react";
import { useEditorStore } from "../store/editorStore";
import { getLanguageLabel } from "../utils/language";
import { t } from "../i18n/translations";

export const StatusBar: React.FC = () => {
  const {
    tabs,
    activeTabId,
    settings,
    setTabLineEnding,
    toggleTabBom,
  } = useEditorStore();
  const activeTab = tabs.find((item) => item.id === activeTabId) ?? null;
  const locale = settings.language;

  if (!activeTab) {
    return (
      <footer className="h-6 shrink-0 flex items-center justify-between px-3 text-[11px] border-t border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
        <span>Rust Editor v0.1.0</span>
        <span>UTF-8</span>
      </footer>
    );
  }

  const lineCount = activeTab.content.split("\n").length;
  const charCount = activeTab.content.length;

  return (
    <footer className="h-6 shrink-0 flex items-center justify-between px-3 text-[11px] border-t border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400">
      <div className="truncate max-w-[50%]" title={activeTab.path ?? activeTab.name}>
        {activeTab.path ?? activeTab.name}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <span>
          {lineCount} {t(locale, "lines")} · {charCount} {t(locale, "characters")}
        </span>

        <button
          type="button"
          onClick={() => toggleTabBom(activeTab.id)}
          className="hover:text-slate-900 dark:hover:text-white"
          title="Toggle UTF-8 BOM"
        >
          {activeTab.hasBom ? "UTF-8 with BOM" : "UTF-8"}
        </button>

        <button
          type="button"
          onClick={() =>
            setTabLineEnding(
              activeTab.id,
              activeTab.lineEnding === "lf" ? "crlf" : "lf",
            )
          }
          className="uppercase hover:text-slate-900 dark:hover:text-white"
          title="Toggle Line Ending (LF / CRLF)"
        >
          {activeTab.lineEnding}
        </button>

        <span className="font-medium text-blue-600 dark:text-blue-400">
          {getLanguageLabel(activeTab.language)}
        </span>
      </div>
    </footer>
  );
};
