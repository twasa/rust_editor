import type { Extension } from "@codemirror/state";
import { markdown } from "@codemirror/lang-markdown";
import { json } from "@codemirror/lang-json";
import { yaml } from "@codemirror/lang-yaml";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { StreamLanguage } from "@codemirror/language";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import type { EditorLanguage } from "../types";

export function detectLanguage(fileName: string): EditorLanguage {
  const lower = fileName.toLowerCase();
  const ext = lower.includes(".") ? lower.split(".").pop() ?? "" : "";

  switch (ext) {
    case "md":
    case "markdown":
    case "mdx":
      return "markdown";
    case "json":
    case "jsonc":
    case "jsonl":
      return "json";
    case "yaml":
    case "yml":
      return "yaml";
    case "toml":
      return "toml";
    case "html":
    case "htm":
    case "xhtml":
    case "svg":
      return "html";
    case "css":
      return "css";
    default:
      return "plaintext";
  }
}

export function supportsPreview(lang: EditorLanguage): boolean {
  return lang !== "plaintext";
}

export function supportsFormatting(lang: EditorLanguage): boolean {
  return lang === "json" || lang === "yaml" || lang === "toml";
}

export function getLanguageLabel(lang: EditorLanguage): string {
  switch (lang) {
    case "markdown":
      return "Markdown";
    case "json":
      return "JSON";
    case "yaml":
      return "YAML";
    case "toml":
      return "TOML";
    case "html":
      return "HTML";
    case "css":
      return "CSS";
    default:
      return "Plain Text";
  }
}

export function getCodeMirrorLanguageExtension(lang: EditorLanguage): Extension[] {
  switch (lang) {
    case "markdown":
      return [markdown()];
    case "json":
      return [json()];
    case "yaml":
      return [yaml()];
    case "toml":
      return [StreamLanguage.define(toml)];
    case "html":
      return [html()];
    case "css":
      return [css()];
    default:
      return [];
  }
}
