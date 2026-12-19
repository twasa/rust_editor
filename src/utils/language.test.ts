import { describe, expect, it } from "vitest";
import {
  detectLanguage,
  supportsFormatting,
  supportsPreview,
} from "./language";

describe("language detection", () => {
  it("maps supported extensions accurately", () => {
    expect(detectLanguage("README.md")).toBe("markdown");
    expect(detectLanguage("config.yaml")).toBe("yaml");
    expect(detectLanguage("docker-compose.yml")).toBe("yaml");
    expect(detectLanguage("Cargo.toml")).toBe("toml");
    expect(detectLanguage("package.json")).toBe("json");
    expect(detectLanguage("index.html")).toBe("html");
    expect(detectLanguage("styles.css")).toBe("css");
    expect(detectLanguage("notes.txt")).toBe("plaintext");
    expect(detectLanguage("Makefile")).toBe("plaintext");
  });

  it("identifies previewable and formattable formats", () => {
    expect(supportsPreview("markdown")).toBe(true);
    expect(supportsPreview("html")).toBe(true);
    expect(supportsPreview("css")).toBe(true);
    expect(supportsPreview("json")).toBe(true);
    expect(supportsPreview("yaml")).toBe(true);
    expect(supportsPreview("toml")).toBe(true);
    expect(supportsPreview("plaintext")).toBe(false);

    expect(supportsFormatting("json")).toBe(true);
    expect(supportsFormatting("yaml")).toBe(true);
    expect(supportsFormatting("toml")).toBe(true);
    expect(supportsFormatting("markdown")).toBe(false);
  });
});
