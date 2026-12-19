import { marked } from "marked";
import DOMPurify from "dompurify";

marked.setOptions({
  gfm: true,
  breaks: true,
});

export function renderMarkdownHtml(source: string): string {
  const rawHtml = marked.parse(source, { async: false }) as string;
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover"],
  });
}

export function extractLocalStylesheetHrefs(html: string): string[] {
  const hrefs: string[] = [];
  const linkRegex = /<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi;
  const hrefRegex = /href=["']([^"']+)["']/i;

  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(html)) !== null) {
    const hrefMatch = hrefRegex.exec(match[0]);
    if (hrefMatch?.[1]) {
      const href = hrefMatch[1].trim();
      // Ignore external URLs and absolute paths
      if (
        !href.startsWith("http://") &&
        !href.startsWith("https://") &&
        !href.startsWith("//") &&
        !href.startsWith("/") &&
        !href.includes("..")
      ) {
        hrefs.push(href);
      }
    }
  }
  return hrefs;
}

export function buildSandboxedHtmlDoc(
  html: string,
  inlinedCssBlocks: string[] = [],
): string {
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; font-src data:;">`;
  const styleBlock =
    inlinedCssBlocks.length > 0
      ? `<style>\n${inlinedCssBlocks.join("\n\n")}\n</style>`
      : "";

  if (/<head[\s>]/i.test(html)) {
    return html.replace(/<head([^>]*)>/i, `<head$1>${cspMeta}${styleBlock}`);
  }
  if (/<html[\s>]/i.test(html)) {
    return html.replace(
      /<html([^>]*)>/i,
      `<html$1><head>${cspMeta}${styleBlock}</head>`,
    );
  }
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  ${cspMeta}
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft JhengHei", sans-serif; padding: 16px; line-height: 1.6; }
  </style>
  ${styleBlock}
</head>
<body>${html}</body>
</html>`;
}

export function buildCssPreviewDoc(css: string): string {
  return buildSandboxedHtmlDoc(
    `<main class="preview-root">
      <header>
        <h1>CSS Live Preview / 即時樣式預覽</h1>
        <p class="lead">Edit your stylesheet on the left to inspect typography, layout, buttons, cards, and form controls.</p>
      </header>
      <section class="card">
        <h2>Card Component</h2>
        <p>Sample paragraph with <a href="#demo">a link</a>, <strong>bold text</strong>, and <code>inline code</code>.</p>
        <div class="actions">
          <button type="button" class="btn primary">Primary Action</button>
          <button type="button" class="btn secondary">Secondary</button>
        </div>
      </section>
      <section class="grid">
        <div class="box">Item 1</div>
        <div class="box">Item 2</div>
        <div class="box">Item 3</div>
      </section>
    </main>`,
    [css],
  );
}
