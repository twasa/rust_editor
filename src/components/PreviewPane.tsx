import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";
import type { FormatResult, OpenTab } from "../types";
import { isTauriRuntime, tauriApi } from "../api/tauri";
import {
  buildCssPreviewDoc,
  buildSandboxedHtmlDoc,
  extractLocalStylesheetHrefs,
  renderMarkdownHtml,
} from "../utils/preview";
import { StructuredTreeView } from "./StructuredTreeView";
import { t, type Locale } from "../i18n/translations";

interface PreviewPaneProps {
  tab: OpenTab;
  locale: Locale;
}

export const PreviewPane: React.FC<PreviewPaneProps> = ({ tab, locale }) => {
  const [debouncedContent, setDebouncedContent] = useState(tab.content);
  const [formatResult, setFormatResult] = useState<FormatResult | null>(null);
  const [inlinedCss, setInlinedCss] = useState<string[]>([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedContent(tab.content);
    }, 120);
    return () => clearTimeout(timer);
  }, [tab.content]);

  // Structured validation (JSON / YAML / TOML) via Rust backend
  useEffect(() => {
    if (
      tab.language !== "json" &&
      tab.language !== "yaml" &&
      tab.language !== "toml"
    ) {
      setFormatResult(null);
      return;
    }

    if (isTauriRuntime()) {
      let cancelled = false;
      void tauriApi
        .validateAndFormat(tab.language, debouncedContent)
        .then((res) => {
          if (!cancelled) setFormatResult(res);
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }

    // Fallback in non-Tauri browser/test preview for JSON
    if (tab.language === "json") {
      try {
        const parsed = JSON.parse(debouncedContent);
        setFormatResult({
          valid: true,
          formatted: JSON.stringify(parsed, null, 2),
          parsedJson: parsed,
          errorMessage: null,
          errorLine: null,
          errorColumn: null,
        });
      } catch (err) {
        setFormatResult({
          valid: false,
          formatted: null,
          parsedJson: null,
          errorMessage: err instanceof Error ? err.message : String(err),
          errorLine: null,
          errorColumn: null,
        });
      }
    }
  }, [tab.language, debouncedContent]);

  // Inline local relative stylesheets for HTML preview
  useEffect(() => {
    if (tab.language !== "html" || !tab.path || !isTauriRuntime()) {
      setInlinedCss([]);
      return;
    }
    const hrefs = extractLocalStylesheetHrefs(debouncedContent);
    if (hrefs.length === 0) {
      setInlinedCss([]);
      return;
    }
    let cancelled = false;
    void Promise.all(
      hrefs.map((href) =>
        tauriApi.readLocalAsset(tab.path!, href).catch(() => ""),
      ),
    ).then((blocks) => {
      if (!cancelled) setInlinedCss(blocks.filter(Boolean));
    });
    return () => {
      cancelled = true;
    };
  }, [tab.language, tab.path, debouncedContent]);

  const markdownHtml = useMemo(() => {
    if (tab.language !== "markdown") return "";
    return renderMarkdownHtml(debouncedContent);
  }, [tab.language, debouncedContent]);

  const sandboxDoc = useMemo(() => {
    if (tab.language === "html") {
      return buildSandboxedHtmlDoc(debouncedContent, inlinedCss);
    }
    if (tab.language === "css") {
      return buildCssPreviewDoc(debouncedContent);
    }
    return "";
  }, [tab.language, debouncedContent, inlinedCss]);

  if (tab.language === "markdown") {
    return (
      <div
        className="h-full overflow-y-auto p-6 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 select-text markdown-body"
        data-testid="markdown-preview"
        dangerouslySetInnerHTML={{ __html: markdownHtml }}
      />
    );
  }

  if (tab.language === "html" || tab.language === "css") {
    return (
      <div className="h-full flex flex-col bg-white dark:bg-slate-950">
        <div className="h-7 shrink-0 px-3 flex items-center gap-1.5 text-[11px] border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span className="truncate">{t(locale, "htmlSandboxNote")}</span>
        </div>
        <iframe
          title={`${tab.name} preview`}
          sandbox="allow-scripts"
          srcDoc={sandboxDoc}
          className="flex-1 w-full bg-white border-0"
          data-testid="sandbox-iframe"
        />
      </div>
    );
  }

  if (
    tab.language === "json" ||
    tab.language === "yaml" ||
    tab.language === "toml"
  ) {
    return (
      <div className="h-full flex flex-col bg-white dark:bg-slate-950">
        {formatResult && (
          <div
            className={`px-3 py-1.5 text-xs flex items-center gap-2 border-b ${
              formatResult.valid
                ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
            }`}
          >
            {formatResult.valid ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t(locale, "validSyntax")}</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {t(locale, "invalidSyntax")}
                  {formatResult.errorLine
                    ? ` (${t(locale, "lineCol", {
                        line: formatResult.errorLine,
                        col: formatResult.errorColumn ?? 1,
                      })})`
                    : ""}
                  : {formatResult.errorMessage}
                </span>
              </>
            )}
          </div>
        )}

        <div className="flex-1 overflow-auto">
          {formatResult?.valid && formatResult.parsedJson !== undefined ? (
            <StructuredTreeView data={formatResult.parsedJson} />
          ) : (
            <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
              {formatResult?.errorMessage ?? "..."}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex items-center justify-center p-6 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950">
      {t(locale, "previewUnavailable")}
    </div>
  );
};
