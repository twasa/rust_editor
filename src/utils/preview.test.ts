import { describe, expect, it } from "vitest";
import {
  buildCssPreviewDoc,
  buildSandboxedHtmlDoc,
  extractLocalStylesheetHrefs,
  renderMarkdownHtml,
} from "./preview";

describe("preview utilities", () => {
  it("renders GFM Markdown and strips script tags", () => {
    const html = renderMarkdownHtml(
      "# 標題\n\n- 項目一\n\n<script>alert('xss')</script>",
    );
    expect(html).toContain("<h1>標題</h1>");
    expect(html).toContain("<li>項目一</li>");
    expect(html).not.toContain("<script>");
  });

  it("extracts only safe relative stylesheet hrefs", () => {
    const html = `
      <link rel="stylesheet" href="style.css" />
      <link rel="stylesheet" href="sub/theme.css" />
      <link rel="stylesheet" href="../evil.css" />
      <link rel="stylesheet" href="https://cdn.example.com/app.css" />
      <link rel="stylesheet" href="/etc/passwd" />
    `;
    expect(extractLocalStylesheetHrefs(html)).toEqual([
      "style.css",
      "sub/theme.css",
    ]);
  });

  it("wraps HTML with offline CSP meta and inlined CSS", () => {
    const doc = buildSandboxedHtmlDoc("<h1>Hello</h1>", ["h1 { color: red; }"]);
    expect(doc).toContain("Content-Security-Policy");
    expect(doc).toContain("default-src 'none'");
    expect(doc).toContain("h1 { color: red; }");
  });

  it("builds a CSS preview showcase document", () => {
    const doc = buildCssPreviewDoc(".btn { background: blue; }");
    expect(doc).toContain(".btn { background: blue; }");
    expect(doc).toContain("CSS Live Preview");
  });
});
