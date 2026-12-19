import React, { useEffect, useRef } from "react";
import { EditorState, Compartment } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  defaultHighlightStyle,
  syntaxHighlighting,
  bracketMatching,
  indentOnInput,
  HighlightStyle,
} from "@codemirror/language";
import { search, searchKeymap, highlightSelectionMatches } from "@codemirror/search";
import { tags } from "@lezer/highlight";
import type { EditorLanguage } from "../types";
import { getCodeMirrorLanguageExtension } from "../utils/language";

const darkHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: "#c084fc" },
  { tag: [tags.name, tags.deleted, tags.character, tags.macroName], color: "#e2e8f0" },
  { tag: [tags.propertyName], color: "#38bdf8" },
  { tag: [tags.function(tags.variableName), tags.labelName], color: "#60a5fa" },
  { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: "#fb923c" },
  { tag: [tags.definition(tags.name), tags.separator], color: "#cbd5e1" },
  { tag: [tags.typeName, tags.className, tags.number, tags.changed, tags.annotation], color: "#facc15" },
  { tag: [tags.operator, tags.operatorKeyword, tags.url, tags.escape], color: "#22d3ee" },
  { tag: [tags.meta, tags.comment], color: "#64748b", fontStyle: "italic" },
  { tag: tags.strong, fontWeight: "bold", color: "#f8fafc" },
  { tag: tags.emphasis, fontStyle: "italic", color: "#e2e8f0" },
  { tag: tags.heading, fontWeight: "bold", color: "#38bdf8" },
  { tag: [tags.atom, tags.bool], color: "#fb923c" },
  { tag: [tags.processingInstruction, tags.string, tags.inserted], color: "#4ade80" },
  { tag: tags.invalid, color: "#f87171" },
]);

function createThemeExtension(isDark: boolean, fontSize: number) {
  return EditorView.theme(
    {
      "&": {
        height: "100%",
        fontSize: `${fontSize}px`,
        backgroundColor: isDark ? "#020617" : "#ffffff",
        color: isDark ? "#e2e8f0" : "#0f172a",
      },
      ".cm-scroller": {
        overflow: "auto",
        fontFamily:
          'JetBrains Mono, "Cascadia Code", Consolas, "Noto Sans Mono CJK TC", monospace',
        lineHeight: "1.6",
      },
      ".cm-gutters": {
        backgroundColor: isDark ? "#0f172a" : "#f8fafc",
        color: isDark ? "#475569" : "#94a3b8",
        borderRight: isDark ? "1px solid #1e293b" : "1px solid #e2e8f0",
      },
      ".cm-activeLine": {
        backgroundColor: isDark
          ? "rgba(51, 65, 85, 0.25)"
          : "rgba(226, 232, 240, 0.45)",
      },
      ".cm-activeLineGutter": {
        backgroundColor: isDark ? "#1e293b" : "#e2e8f0",
      },
      ".cm-cursor": {
        borderLeftColor: isDark ? "#38bdf8" : "#2563eb",
      },
    },
    { dark: isDark },
  );
}

interface CodeEditorProps {
  tabId: string;
  content: string;
  language: EditorLanguage;
  isDark: boolean;
  wordWrap: boolean;
  fontSize: number;
  onChange: (value: string) => void;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  tabId,
  content,
  language,
  isDark,
  wordWrap,
  fontSize,
  onChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const langComp = useRef(new Compartment());
  const themeComp = useRef(new Compartment());
  const wrapComp = useRef(new Compartment());
  const highlightComp = useRef(new Compartment());

  useEffect(() => {
    if (!containerRef.current) return;

    const state = EditorState.create({
      doc: content,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        drawSelection(),
        history(),
        bracketMatching(),
        indentOnInput(),
        search({ top: true }),
        highlightSelectionMatches(),
        keymap.of([
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
          indentWithTab,
        ]),
        langComp.current.of(getCodeMirrorLanguageExtension(language)),
        themeComp.current.of(createThemeExtension(isDark, fontSize)),
        highlightComp.current.of(
          syntaxHighlighting(isDark ? darkHighlight : defaultHighlightStyle),
        ),
        wrapComp.current.of(wordWrap ? EditorView.lineWrapping : []),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Re-create editor cleanly when switching tabs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabId]);

  // Sync external updates (e.g., formatting or reload from disk)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== content) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: content },
      });
    }
  }, [content]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: langComp.current.reconfigure(
        getCodeMirrorLanguageExtension(language),
      ),
    });
  }, [language]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: [
        themeComp.current.reconfigure(createThemeExtension(isDark, fontSize)),
        highlightComp.current.reconfigure(
          syntaxHighlighting(isDark ? darkHighlight : defaultHighlightStyle),
        ),
      ],
    });
  }, [isDark, fontSize]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: wrapComp.current.reconfigure(
        wordWrap ? EditorView.lineWrapping : [],
      ),
    });
  }, [wordWrap]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full overflow-hidden select-text"
      data-testid="code-editor"
    />
  );
};
