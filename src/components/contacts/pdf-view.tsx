"use client";

import { useEffect, useRef, useState } from "react";

const MAX_PAGES = 40;

/**
 * Draws a PDF's pages on the page itself with pdf.js, so it shows the same on
 * every device – including phones whose browsers can't show PDFs inline.
 */
export function PdfView({ src, name }: { src: string; name: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ status: "loading" | "ready" | "failed"; pages: number }>({ status: "loading", pages: 0 });

  useEffect(() => {
    let cancelled = false;
    const el = holder.current;
    (async () => {
      try {
        // pdf.js's "legacy" build carries what older phones and browsers are missing; the
        // standard build only runs on the very newest. Its worker runs on the page itself,
        // so there's no separate worker file to serve.
        const [pdfjs, response] = await Promise.all([import("pdfjs-dist/legacy/build/pdf.mjs"), fetch(src)]);
        await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs");
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const task = pdfjs.getDocument({ data: new Uint8Array(await response.arrayBuffer()) });
        const pdf = await task.promise;
        if (cancelled || !el) return;
        const count = Math.min(pdf.numPages, MAX_PAGES);
        const width = el.clientWidth || 600;
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        for (let n = 1; n <= count && !cancelled; n++) {
          const page = await pdf.getPage(n);
          const scale = width / page.getViewport({ scale: 1 }).width;
          const viewport = page.getViewport({ scale: scale * ratio });
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.className = "block h-auto w-full rounded-lg border border-line bg-white";
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", `${name}, page ${n} of ${pdf.numPages}`);
          el.appendChild(canvas);
          await page.render({ canvas, viewport }).promise;
        }
        if (!cancelled) setState({ status: "ready", pages: pdf.numPages });
        await task.destroy();
      } catch {
        if (!cancelled) setState({ status: "failed", pages: 0 });
      }
    })();
    return () => {
      cancelled = true;
      el?.replaceChildren();
    };
  }, [src, name]);

  return (
    <div>
      {state.status === "loading" ? <p className="mb-3 text-sm text-ink-3">Loading the PDF…</p> : null}
      {state.status === "failed" ? (
        <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-ink-3">This PDF couldn&apos;t be shown here. You can still download it.</p>
      ) : null}
      <div ref={holder} className="space-y-3" data-testid="pdf-pages" />
      {state.status === "ready" && state.pages > MAX_PAGES ? (
        <p className="mt-3 text-xs text-ink-3">Showing the first {MAX_PAGES} of {state.pages} pages. Download the file to see the rest.</p>
      ) : null}
    </div>
  );
}
