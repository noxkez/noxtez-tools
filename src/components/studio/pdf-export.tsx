"use client";
import {namedFile} from "../output-name";
import { useRef, useState } from "react";
import { Download, X } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { save, errorText } from "./common";
import { exportPicture } from "@/engine/creative";

export function PdfExport({
  filename,
  doc,
  page,
  bytes,
  disabled,
}: {
  filename:string;
  doc: PDFDocumentProxy | null;
  page: number;
  bytes?: Uint8Array;
  disabled: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [format, pick] = useState("PNG"),
    [first, start] = useState(1),
    [last, end] = useState(1),
    [quality, choose] = useState(2);
  const [message, say] = useState(""),
    [issue, warn] = useState("");
  const stop = useRef(false);
  async function exportFile() {
    if (!doc || disabled || message) return;
    warn("");
    stop.current = false;
    try {
      if (
        !Number.isInteger(first) ||
        !Number.isInteger(last) ||
        first < 1 ||
        last < first ||
        last > doc.numPages
      )
        throw Error("Choose a valid range within the document.");
      const count = last - first + 1;
      if (count > 80 && format !== "PDF")
        throw Error("Select at most 80 pages per conversion.");
      const prefix = namedFile(filename,"pages-" + first + "-" + last+"."+format.toLowerCase()).split(".")[0];
      if (format === "PDF") {
        say("Preparing pages…");
        const { PDFDocument } = await import("pdf-lib");
        const source = await PDFDocument.load(bytes ?? (await doc.getData())),
          out = await PDFDocument.create();
        const sheets = await out.copyPages(
          source,
          Array.from({ length: count }, (_, i) => first - 1 + i),
        );
        sheets.forEach((p) => out.addPage(p));
        const data = await out.save();
        if (!stop.current)
          save(
            prefix + ".pdf",
            new Blob([new Uint8Array(data)], { type: "application/pdf" }),
          );
        return;
      }
      const extract = format === "TXT" || format === "DOCX" || format === "ODT";
      const images: Record<string, Uint8Array> = {};
      const content: string[] = [];
      let total = 0;
      for (let i = first; i <= last; i++) {
        if (stop.current) return;
        say("Reading page " + i + " of " + last + "…");
        const p = await doc.getPage(i);
        if (extract) {
          const result = await p.getTextContent();
          content.push(
            result.items
              .map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : " ") : ""))
              .join("")
              .trim(),
          );
          continue;
        }
        const v = p.getViewport({ scale: quality });
        if (
          v.width * v.height > 24_000_000 ||
          Math.max(v.width, v.height) > 16384
        )
          throw Error("Choose a lower resolution.");
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(v.width);
        canvas.height = Math.ceil(v.height);
        await p.render({ canvas, viewport: v }).promise;
        const blob = await exportPicture(canvas, format, 93);
        canvas.width = canvas.height = 0;
        if (stop.current) return;
        const name =
          "page-" + String(i).padStart(3, "0") + "." + format.toLowerCase();
        if (count === 1) {
          save(namedFile(filename,name), blob);
          return;
        }
        total += blob.size;
        if (total > 100_000_000)
          throw Error("Select fewer pages or a lower resolution.");
        images[name] = new Uint8Array(await blob.arrayBuffer());
      }
      if (stop.current) return;
      if (extract) {
        if (!content.some(Boolean))
          throw Error("No selectable text. Run OCR on a scan first.");
        if (format === "DOCX" || format === "ODT") {
          const { exportReport } = await import("@/engine/result-exports");
          const report = await exportReport(
            {
              title: "Pages " + first + "–" + last,
              text: content.join("\n\n"),
            },
            format,
          );
          if (!stop.current) save(prefix + "." + format.toLowerCase(), report);
        } else save(prefix + ".txt", content.join("\n\n\f\n\n"));
        return;
      }
      const { zipSync } = await import("fflate");
      if (!stop.current)
        save(
          prefix + ".zip",
          new Blob([new Uint8Array(zipSync(images, { level: 0 }))], {
            type: "application/zip",
          }),
        );
    } catch (e) {
      if (!stop.current) warn(errorText(e));
    } finally {
      say("");
    }
  }
  return (
    <>
      <button
        type="button"
        className="button button-outline"
        disabled={disabled || !!message}
        onClick={() => {
          start(page + 1);
          end(page + 1);
          warn("");
          dialog.current?.showModal();
        }}
      >
        Export pages
      </button>
      <dialog
        ref={dialog}
        className="export-dialog"
        aria-label="Export pages"
        onCancel={(e) => {
          if (message) {
            e.preventDefault();
            stop.current = true;
          }
        }}
      >
        <div className="visual-row">
          <h2>Export pages</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close export"
            onClick={() => {
              stop.current = true;
              dialog.current?.close();
            }}
          >
            <X />
          </button>
        </div>
        <fieldset disabled={!!message} className="studio-stack">
          <label className="field">
            File format
            <select value={format} onChange={(e) => pick(e.target.value)}>
              {["PNG", "JPEG", "WebP", "BMP", "PDF", "TXT", "DOCX", "ODT"].map(
                (f) => (
                  <option key={f}>{f}</option>
                ),
              )}
            </select>
          </label>
          <div className="export-numbers">
            <label className="field">
              First page
              <input
                type="number"
                min={1}
                max={doc?.numPages}
                value={first}
                onChange={(e) => start(+e.target.value)}
              />
            </label>
            <label className="field">
              Last page
              <input
                type="number"
                min={1}
                max={doc?.numPages}
                value={last}
                onChange={(e) => end(+e.target.value)}
              />
            </label>
          </div>
          <button
            type="button"
            className="button button-outline"
            onClick={() => {
              start(1);
              end(doc?.numPages ?? 1);
            }}
          >
            All pages
          </button>
          {format === "TXT" || format === "DOCX" || format === "ODT" ? (
            <small>
              Extract selectable text. Images and signatures are excluded.
            </small>
          ) : format === "PDF" ? (
            <small>
              Copies selected pages. The exported range excludes document
              bookmarks.
            </small>
          ) : (
            <>
              <label className="field">
                Resolution
                <select
                  value={quality}
                  onChange={(e) => choose(+e.target.value)}
                >
                  {[1, 2, 3].map((n) => (
                    <option value={n} key={n}>
                      {72 * n} dpi
                    </option>
                  ))}
                </select>
              </label>
              <small>Multiple images download together as a ZIP.</small>
            </>
          )}
          <button
            type="button"
            className="button button-primary"
            onClick={() => void exportFile()}
          >
            <Download size={16} />
            Save pages
          </button>
        </fieldset>
        {message && (
          <button
            type="button"
            className="button destructive"
            onClick={() => (stop.current = true)}
          >
            Cancel · {message}
          </button>
        )}
        {issue && <p role="alert">{issue}</p>}
      </dialog>
    </>
  );
}
