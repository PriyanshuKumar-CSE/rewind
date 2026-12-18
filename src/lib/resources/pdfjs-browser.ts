import type { PdfJs } from "./extract";

let loading: Promise<PdfJs> | undefined;

/** Loads pdf.js on demand in the browser, with parsing in a Web Worker. */
export function loadPdfJs(): Promise<PdfJs> {
  loading ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    return pdfjs as unknown as PdfJs;
  });
  return loading;
}
