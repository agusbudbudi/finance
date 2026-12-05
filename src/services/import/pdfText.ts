import { getDocument, GlobalWorkerOptions, PasswordResponses } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

/** A run of text on one visual line, after merging adjacent pdf.js items. */
export interface TextSegment {
  page: number;
  x: number; // left edge (PDF units)
  xEnd: number; // right edge
  y: number; // baseline, larger = higher on the page
  text: string;
}

export class PdfPasswordError extends Error {
  constructor(public reason: "required" | "incorrect") {
    super(reason === "required" ? "This PDF is password protected." : "Incorrect password.");
    this.name = "PdfPasswordError"; // checked by name because the module is loaded lazily
  }
}

/**
 * Extract positioned text from a PDF entirely in the browser.
 * Items on the same line that sit close together are merged into one segment,
 * so "29 Sep 2026" stays one segment even if pdf.js splits it.
 */
export const extractPdfText = async (data: ArrayBuffer, password?: string): Promise<TextSegment[]> => {
  const task = getDocument({ data: new Uint8Array(data), password, isEvalSupported: false });
  let pdf;
  try {
    pdf = await task.promise;
  } catch (err: unknown) {
    const e = err as { name?: string; code?: number };
    if (e?.name === "PasswordException") {
      throw new PdfPasswordError(e.code === PasswordResponses.INCORRECT_PASSWORD ? "incorrect" : "required");
    }
    throw err;
  }

  const segments: TextSegment[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const raw = content.items
      .filter((it): it is typeof it & { str: string; transform: number[]; width: number } => "str" in it)
      .filter((it) => it.str.trim() !== "")
      .map((it) => ({ x: it.transform[4], y: it.transform[5], w: it.width, text: it.str }));

    // Group into lines (same baseline within 2pt), then merge close neighbours.
    raw.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines: (typeof raw)[] = [];
    for (const it of raw) {
      const line = lines.find((l) => Math.abs(l[0].y - it.y) <= 2);
      if (line) line.push(it);
      else lines.push([it]);
    }
    for (const line of lines) {
      line.sort((a, b) => a.x - b.x);
      let cur: TextSegment | null = null;
      for (const it of line) {
        const gap = cur ? it.x - cur.xEnd : Infinity;
        if (cur && gap < 6) {
          cur.text += (gap > 1 && !cur.text.endsWith(" ") && !it.text.startsWith(" ") ? " " : "") + it.text;
          cur.xEnd = it.x + it.w;
        } else {
          if (cur) segments.push(cur);
          cur = { page: p, x: it.x, xEnd: it.x + it.w, y: it.y, text: it.text };
        }
      }
      if (cur) segments.push(cur);
    }
  }
  await pdf.destroy();
  return segments.map((s) => ({ ...s, text: s.text.replace(/\s+/g, " ").trim() }));
};
