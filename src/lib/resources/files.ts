// File rules shared by the upload UI. The database and storage bucket enforce
// the same limits; these checks exist to give clear errors before uploading.

export const MAX_FILE_BYTES = 25 * 1024 * 1024; // keep in sync with the bucket

export const ACCEPTED_TYPES = {
  "application/pdf": { extensions: ["pdf"], label: "PDF" },
  "text/plain": { extensions: ["txt"], label: "Text" },
  "text/markdown": { extensions: ["md", "markdown"], label: "Markdown" },
  "image/png": { extensions: ["png"], label: "Image" },
  "image/jpeg": { extensions: ["jpg", "jpeg"], label: "Image" },
  "image/webp": { extensions: ["webp"], label: "Image" },
} as const;

export type AcceptedMimeType = keyof typeof ACCEPTED_TYPES;

/** Value for an <input type="file" accept="..."> attribute. */
export const ACCEPT_ATTRIBUTE = Object.entries(ACCEPTED_TYPES)
  .flatMap(([mime, { extensions }]) => [
    mime,
    ...extensions.map((ext) => `.${ext}`),
  ])
  .join(",");

export type FileCheck =
  { ok: true; mimeType: AcceptedMimeType } | { ok: false; reason: string };

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

function isAccepted(mime: string): mime is AcceptedMimeType {
  return Object.hasOwn(ACCEPTED_TYPES, mime);
}

/**
 * Decides whether a file can be uploaded. Browsers often report an empty or
 * generic type for text files, so the extension is used as a fallback.
 */
export function checkFile(file: {
  name: string;
  size: number;
  type: string;
}): FileCheck {
  if (file.size === 0) {
    return { ok: false, reason: `“${file.name}” is empty.` };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      reason: `“${file.name}” is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_FILE_BYTES)}.`,
    };
  }

  const ext = extensionOf(file.name);
  const byExtension = (Object.keys(ACCEPTED_TYPES) as AcceptedMimeType[]).find(
    (mime) =>
      (ACCEPTED_TYPES[mime].extensions as readonly string[]).includes(ext),
  );

  if (isAccepted(file.type)) {
    // Trust the browser's type only when the extension agrees (or is absent).
    if (!ext || byExtension === file.type || !byExtension) {
      return { ok: true, mimeType: file.type };
    }
    return { ok: true, mimeType: byExtension };
  }
  if (
    byExtension &&
    (file.type === "" || file.type === "application/octet-stream")
  ) {
    return { ok: true, mimeType: byExtension };
  }
  if (
    byExtension &&
    file.type.startsWith("text/") &&
    byExtension.startsWith("text/")
  ) {
    return { ok: true, mimeType: byExtension };
  }
  return {
    ok: false,
    reason: `“${file.name}” isn't a supported file. Upload PDFs, text or Markdown files, or PNG, JPEG or WebP images.`,
  };
}

/** A readable default title: "unit-3_normalisation.pdf" → "unit 3 normalisation". */
export function titleFromFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "");
  const title = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return (title || name).slice(0, 200);
}

/**
 * A storage-safe file name: any directory part is dropped, the stem keeps only
 * letters, digits, "_" and "-", and a short alphanumeric extension is kept.
 */
export function storageFileName(name: string): string {
  const baseName = name.split(/[\\/]/).pop() ?? "";
  const ext = /\.([a-z0-9]{1,10})$/i.exec(baseName)?.[1]?.toLowerCase() ?? "";
  const stem = (ext ? baseName.slice(0, -(ext.length + 1)) : baseName)
    .normalize("NFKD")
    .replace(/[^\w-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
  const safeStem = stem || "file";
  return ext ? `${safeStem}.${ext}` : safeStem;
}

/** Hex SHA-256 of the file's bytes, used to detect duplicate uploads. */
export async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}
