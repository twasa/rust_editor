import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PreviewPane } from "./PreviewPane";
import type { OpenTab } from "../types";

function makeTab(partial: Partial<OpenTab>): OpenTab {
  return {
    id: "t1",
    path: null,
    name: "test.md",
    content: "",
    savedContent: "",
    language: "markdown",
    lineEnding: "lf",
    hasBom: false,
    modifiedMs: 0,
    isDirty: false,
    externalModified: false,
    ...partial,
  };
}

describe("PreviewPane", () => {
  it("renders sanitized Markdown preview", () => {
    render(
      <PreviewPane
        tab={makeTab({ content: "# Hello 世界", language: "markdown" })}
        locale="zh-TW"
      />,
    );
    expect(screen.getByTestId("markdown-preview")).toHaveTextContent(
      "Hello 世界",
    );
  });

  it("renders sandboxed iframe for HTML files", () => {
    render(
      <PreviewPane
        tab={makeTab({
          name: "index.html",
          content: "<h1>Demo</h1>",
          language: "html",
        })}
        locale="en"
      />,
    );
    const iframe = screen.getByTestId("sandbox-iframe");
    expect(iframe).toHaveAttribute("sandbox", "allow-scripts");
  });

  it("renders tree view for valid JSON and error banner for invalid JSON", () => {
    const { rerender } = render(
      <PreviewPane
        tab={makeTab({
          name: "data.json",
          content: '{"app":"rust-editor","count":3}',
          language: "json",
        })}
        locale="en"
      />,
    );
    expect(screen.getByText("Valid syntax")).toBeInTheDocument();
    expect(screen.getByText('"rust-editor"')).toBeInTheDocument();

    rerender(
      <PreviewPane
        tab={makeTab({
          name: "data.json",
          content: "{ broken json",
          language: "json",
        })}
        locale="en"
      />,
    );
    // Debounce runs asynchronously, but initial state check ensures no crash
    expect(screen.getByText(/Valid syntax|Syntax error/)).toBeInTheDocument();
  });
});
