"use client";
import { useState } from "react";
import {namedFile} from "./output-name";
import { Download, Files } from "lucide-react";
import type { ToolOutput } from "@/engine/types";
import type { ReportFormat } from "@/engine/result-exports";
import { save, errorText } from "./studio/common";
import { exportPicture } from "@/engine/creative";

export function ExportCenter({
  outputName,
  id,
  title,
  text,
  rows,
  table,
  files,
  canvas,
}: {
  outputName?:string;
  id: string;
  title: string;
  text?: string;
  rows?: ToolOutput["rows"];
  table?: (string | number)[][];
  files?: ToolOutput["files"];
  canvas?: () => HTMLCanvasElement | null;
}) {
  const [format, select] = useState(""),
    [quality,setQuality] = useState(94),
    [filename,setFilename] = useState(""),
    [busy, working] = useState(false),
    [error, warn] = useState("");
  const reports = !!(text || rows?.length || table?.length),
    graphic = canvas || files?.[0]?.blob.type.startsWith("image/");
  const choices = [
    ...(reports
      ? [
          ...(rows?.length || table?.length
            ? ["XLSX", "CSV", "TSV", "TXT", "DOCX"]
            : ["DOCX", "TXT", "XLSX", "CSV", "TSV"]),
          "JSON",
          "JSONL",
          "ODS",
          "ODT",
          "Markdown",
          "HTML",
          "XML",
          "PDF",
        ]
      : []),
    ...(graphic ? ["PNG", "JPEG", "WebP", "BMP", "Image PDF"] : []),
    ...((files?.length ?? 0) > 1 ? ["ZIP"] : []),
  ];
  if (!choices.length) return null;
  const chosen = choices.includes(format) ? format : choices[0];
  async function run() {
    working(true);
    warn("");
    try {
      let blob: Blob;
      if (chosen === "ZIP")
        blob = await (
          await import("@/engine/result-exports")
        ).archiveResults(files!);
      else if (["PNG", "JPEG", "WebP", "BMP", "Image PDF"].includes(chosen)) {
        const source = canvas?.();
        let c = source;
        if (!c && files?.[0]) {
          const url = URL.createObjectURL(files[0].blob);
          try {
            const img = new Image();
            img.src = url;
            await img.decode();
            const w = img.naturalWidth,
              h = img.naturalHeight;
            if (!w || !h || w * h > 32000000)
              throw Error("Resize the image before converting.");
            c = document.createElement("canvas");
            c.width = w;
            c.height = h;
            c.getContext("2d")!.drawImage(img, 0, 0);
          } finally {
            URL.revokeObjectURL(url);
          }
        }
        if (!c) throw Error("No image yet.");
        if (chosen === "Image PDF") {
          const { PDFDocument } = await import("pdf-lib");
          const pdf = await PDFDocument.create();
          const png = await exportPicture(c, "PNG", 100);
          const img = await pdf.embedPng(await png.arrayBuffer()),
            scale = Math.min(1, 1440 / Math.max(img.width, img.height));
          const dims = img.scale(scale);
          pdf
            .addPage([dims.width, dims.height])
            .drawImage(img, { x: 0, y: 0, ...dims });
          blob = new Blob([new Uint8Array(await pdf.save())], {
            type: "application/pdf",
          });
        } else blob = await exportPicture(c, chosen, quality);
      } else
        blob = await (
          await import("@/engine/result-exports")
        ).exportReport({ title, rows, text, table }, chosen as ReportFormat);
      const ext =
        chosen === "Markdown"
          ? "md"
          : chosen === "Image PDF"
            ? "pdf"
            : chosen.toLowerCase();
      const stem=filename.normalize("NFC").replace(/[^\p{L}\p{M}\p{N} _()-]/gu,"_").trim();
      const safe=stem && !/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(stem) ? stem : id+"-result";
      save(outputName===undefined?safe+"."+ext:namedFile(outputName,id+"-result."+ext), blob);
    } catch (e) {
      warn(errorText(e));
    } finally {
      working(false);
    }
  }
  return (
    <div className="export-center">
      <div>
        <label>
          Export as
          <select
            aria-label="Result format"
            value={chosen}
            onChange={(e) => {
              select(e.target.value);
              warn("");
            }}
          >
            {choices.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {outputName===undefined&&<label>File name
          <input type="text" value={filename} placeholder={id+"-result"} maxLength={70}
            onChange={event=>setFilename(event.target.value)} autoComplete="off" />
        </label>}
        <button
          type="button"
          className="button button-primary"
          disabled={busy}
          onClick={() => void run()}
        >
          {chosen === "ZIP" ? <Files size={17} /> : <Download size={17} />}
          {busy ? "Preparing…" : "Save export"}
        </button>
      </div>
      {(chosen==="JPEG" || chosen==="WebP") && <label className="export-quality">Image quality · {quality}%
        <input type="range" min={10} max={100} value={quality} onChange={event=>setQuality(Number(event.target.value))}/>
      </label>}
      {graphic && files && files.length > 1 && chosen !== "ZIP" && (
        <small>Image formats use the first result.</small>
      )}
      {chosen === "PDF" && (
        <small>Printable pages. Use TXT to keep selectable text.</small>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
