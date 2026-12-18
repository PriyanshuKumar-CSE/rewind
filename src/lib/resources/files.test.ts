import { describe, expect, it } from "vitest";

import {
  checkFile,
  formatBytes,
  MAX_FILE_BYTES,
  sha256Hex,
  storageFileName,
  titleFromFileName,
} from "./files";

describe("checkFile", () => {
  it("accepts a PDF", () => {
    expect(
      checkFile({ name: "notes.pdf", size: 1000, type: "application/pdf" }),
    ).toEqual({
      ok: true,
      mimeType: "application/pdf",
    });
  });

  it("infers Markdown from the extension when the browser gives no type", () => {
    expect(checkFile({ name: "summary.md", size: 10, type: "" })).toEqual({
      ok: true,
      mimeType: "text/markdown",
    });
  });

  it("uses the extension when the browser reports generic text", () => {
    expect(
      checkFile({ name: "summary.md", size: 10, type: "text/plain" }),
    ).toEqual({
      ok: true,
      mimeType: "text/markdown",
    });
  });

  it("rejects empty files", () => {
    const result = checkFile({
      name: "blank.pdf",
      size: 0,
      type: "application/pdf",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects files over the size limit with the sizes in the message", () => {
    const result = checkFile({
      name: "huge.pdf",
      size: MAX_FILE_BYTES + 1,
      type: "application/pdf",
    });
    expect(result).toEqual({
      ok: false,
      reason: expect.stringContaining("25 MB"),
    });
  });

  it("rejects unsupported types", () => {
    const result = checkFile({
      name: "setup.exe",
      size: 10,
      type: "application/x-msdownload",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects a disguised executable with a PDF type but unknown extension", () => {
    expect(checkFile({ name: "notes.exe", size: 10, type: "" }).ok).toBe(false);
  });
});

describe("titleFromFileName", () => {
  it("turns separators into spaces and drops the extension", () => {
    expect(titleFromFileName("unit-3_normalisation.pdf")).toBe(
      "unit 3 normalisation",
    );
  });

  it("falls back to the full name when nothing is left", () => {
    expect(titleFromFileName(".pdf")).toBe(".pdf");
  });
});

describe("storageFileName", () => {
  it("removes unsafe characters but keeps the extension", () => {
    expect(storageFileName("DBMS notes (final).PDF")).toBe(
      "DBMS-notes-final.pdf",
    );
  });

  it("drops directory parts, so path traversal is impossible", () => {
    expect(storageFileName("../../etc/passwd")).toBe("passwd");
    expect(storageFileName("..\\..\\win.ini")).toBe("win.ini");
  });

  it("never starts with a dot", () => {
    expect(storageFileName("...hidden.txt")).toBe("hidden.txt");
  });

  it("handles names with no usable characters", () => {
    expect(storageFileName("📘.pdf")).toBe("file.pdf");
  });
});

describe("sha256Hex", () => {
  it("matches the known digest of 'abc'", async () => {
    const bytes = new TextEncoder().encode("abc");
    expect(await sha256Hex(bytes.buffer as ArrayBuffer)).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("formatBytes", () => {
  it("formats sizes for people", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(1.5 * 1024 * 1024)).toBe("1.5 MB");
    expect(formatBytes(25 * 1024 * 1024)).toBe("25 MB");
  });
});
