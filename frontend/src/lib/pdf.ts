import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
// Bundle the pdf.js worker with the app instead of loading it from a CDN.
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;
export const PDF_WORKER_SRC = workerUrl;

// Renders page 1 of a PDF to a small PNG data URL, for the files list.
export const renderThumbnail = async (data: ArrayBuffer, width = 96): Promise<string> => {
  const pdf = await getDocument({ data }).promise;
  try {
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: width / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas context");
    await page.render({ canvasContext: context, viewport }).promise;
    return canvas.toDataURL("image/png");
  } finally {
    await pdf.destroy();
  }
};
