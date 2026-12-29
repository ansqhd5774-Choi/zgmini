import {createHash} from "node:crypto";
import {getDocument} from "pdfjs-dist/legacy/build/pdf.mjs";
import {createWorker} from "tesseract.js";
import {createCanvas} from "@napi-rs/canvas";
import {isAbsolute} from "node:path";
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
function verified(bytes, expected) {
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > 20 * 1024 * 1024) throw new Error("INVALID_ATTACHMENT_BYTES");
  const sourceHash = digest(bytes);
  if (sourceHash !== expected) throw new Error("ORIGINAL_HASH_MISMATCH");
  return sourceHash;
}
export async function reviewPdf(bytes, {sha256, langPath, minConfidence = 90} = {}) {
  const sourceHash = verified(bytes, sha256);
  const task = getDocument({data: Uint8Array.from(bytes), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: true});
  try {
    const pdf = await task.promise;
    if (!pdf.numPages || pdf.numPages > 100) throw new Error("PDF_PAGE_LIMIT");
    const pages = []; let usedOcr = false;
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      try {
        const content = await page.getTextContent();
        let text = content.items.map(item => typeof item.str === "string" ? item.str + (item.hasEOL ? "\n" : " ") : "").join("").trim();
        if (!text) {
          const viewport = page.getViewport({scale: 2});
          const width = Math.ceil(viewport.width), height = Math.ceil(viewport.height);
          if (width < 1 || height < 1 || width * height > 16000000) throw new Error("PDF_RENDER_LIMIT");
          const canvas = createCanvas(width, height);
          await page.render({canvasContext: canvas.getContext("2d"), viewport, canvas}).promise;
          const image = canvas.toBuffer("image/png");
          const review = await reviewImage(image, {sha256: digest(image), langPath, minConfidence});
          text = review.text.trim(); usedOcr = true;
        }
        pages.push(text);
      } finally { page.cleanup(); }
    }
    return {sourceHash, text: pages.join("\n\n"), complete: true, method: usedOcr ? "PDF_OCR" : "PDF_TEXT", pageCount: pages.length};
  } finally { await task.destroy(); }
}
export async function reviewImage(bytes, {sha256, langPath, minConfidence = 90} = {}) {
  const sourceHash = verified(bytes, sha256);
  if (typeof langPath !== "string" || !isAbsolute(langPath) || !Number.isFinite(minConfidence) || minConfidence < 90 || minConfidence > 100) throw new Error("OCR_CONFIGURATION_REQUIRED");
  const worker = await createWorker("eng", 1, {langPath, cacheMethod: "none", gzip: false});
  try {
    const {data} = await worker.recognize(Buffer.from(bytes));
    if (!data.text?.trim() || !Number.isFinite(data.confidence) || data.confidence < minConfidence) throw new Error("OCR_UNCERTAIN");
    return {sourceHash, text: data.text, complete: true, method: "IMAGE_OCR", confidence: data.confidence};
  } finally { await worker.terminate(); }
}
