"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export async function starterDocument(blank: boolean) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const indigo = rgb(0.36, 0.25, 0.87),
    dark = rgb(0.1, 0.14, 0.24),
    pale = rgb(0.82, 0.84, 0.92);
  for (const [index, title] of [
    "Project overview",
    "Research notes",
    "Design direction",
  ].entries()) {
    const page = doc.addPage([595, 842]);
    if (blank) break;
    page.drawText("A quieter space for focused work.", {
      x: 52,
      y: 568,
      size: 17,
      color: dark,
      font,
    });
    page.drawText("Our new workspace brings shared projects, ideas", {
      x: 52,
      y: 540,
      size: 17,
      color: dark,
      font,
    });
    page.drawText("and everyday tools together.", {
      x: 52,
      y: 512,
      size: 17,
      color: dark,
      font,
    });
    page.drawText("S T U D I O   N O R T H    /    0" + (index + 1), {
      x: 52,
      y: 775,
      size: 13,
      color: indigo,
      font: bold,
    });
    page.drawLine({
      start: { x: 52, y: 735 },
      end: { x: 543, y: 735 },
      color: pale,
      thickness: 1,
    });
    page.drawText(title, { x: 52, y: 630, size: 47, font: bold, color: dark });
    page.drawRectangle({
      x: 52,
      y: 210,
      width: 491,
      height: 235,
      color: rgb(0.955, 0.945, 0.998),
    });
    for (let i = 0; i < 10; i++)
      page.drawRectangle({
        x: 72 + i * 46,
        y: 240,
        width: 33,
        height: 60 + ((i * 47 + index * 35) % 106),
        color: i % 3 === 0 ? indigo : rgb(0.62, 0.51, 0.97),
      });
    page.drawText("Key findings", {
      x: 52,
      y: 158,
      size: 24,
      font: bold,
      color: dark,
    });
    for (let i = 0; i < 5; i++)
      page.drawRectangle({
        x: 52,
        y: 128 - i * 17,
        width: [454, 396, 474, 427, 380][i],
        height: 4,
        color: pale,
      });
  }
  return doc.save();
}

function Thumb({
  doc,
  index,
  selected,
  go,
  disabled,
}: {
  doc: PDFDocumentProxy | null;
  index: number;
  selected: boolean;
  go: () => void;
  disabled: boolean;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [src, show] = useState("");
  useEffect(() => {
    if (!doc || !button.current) return;
    let closed = false,
      render: import("pdfjs-dist").RenderTask | undefined;
    const watch = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        watch.disconnect();
        void (async () => {
          const page = await doc.getPage(index + 1);
          if (closed) return;
          const unit = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: 190 / Math.max(unit.width, unit.height),
          });
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          render = page.render({ canvas, viewport });
          await render.promise;
          if (!closed) show(canvas.toDataURL("image/png"));
          canvas.width = canvas.height = 0;
        })().catch(() => {
          if (!closed) show("");
        });
      },
      { rootMargin: "160px" },
    );
    watch.observe(button.current);
    return () => {
      closed = true;
      watch.disconnect();
      render?.cancel();
    };
  }, [doc, index]);
  return (
    <button
      type="button"
      ref={button}
      aria-label={"Go to page " + (index + 1)}
      aria-current={selected ? "page" : undefined}
      disabled={disabled}
      onClick={go}
    >
      <span>{src ? <img src={src} alt="" /> : index + 1}</span>
      {index + 1}
    </button>
  );
}
export function Pages({
  doc,
  page,
  total,
  go,
  locked,
}: {
  doc: PDFDocumentProxy | null;
  page: number;
  total: number;
  go: (index: number) => void;
  locked: boolean;
}) {
  // Bound memory even when opening long documents. The page selector can jump anywhere.
  const from = Math.max(0, Math.min(page - 24, total - 50));
  return (
    <aside className="page-shelf" aria-label="Document pages">
      <strong>Pages</strong>
      {Array.from({ length: Math.min(total, 50) }, (_, i) => (
        <Thumb
          key={from + i}
          index={from + i}
          doc={doc}
          selected={from + i === page}
          go={() => go(from + i)}
          disabled={locked}
        />
      ))}
    </aside>
  );
}
export function SignPad({ set }: { set: (png: string) => void }) {
  const pad = useRef<HTMLCanvasElement>(null);
  function pen(e: PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget,
      r = c.getBoundingClientRect(),
      ctx = c.getContext("2d")!;
    const x = ((e.clientX - r.left) * c.width) / r.width,
      y = ((e.clientY - r.top) * c.height) / r.height;
    if (e.type === "pointerdown") {
      c.setPointerCapture(e.pointerId);
      ctx.beginPath();
      ctx.moveTo(x, y);
      return;
    }
    if (!c.hasPointerCapture(e.pointerId)) return;
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#19356d";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineTo(x, y);
    ctx.stroke();
    if (e.type === "pointerup") {
      c.releasePointerCapture(e.pointerId);
      set(c.toDataURL("image/png"));
    }
  }
  return (
    <>
      <p>Sign below, then drag a box on the document to place the signature.</p>
      <canvas
        ref={pad}
        width={560}
        height={235}
        className="ink-pad"
        aria-label="Signature pad"
        onPointerDown={pen}
        onPointerMove={pen}
        onPointerUp={pen}
      />
      <button
        className="button destructive"
        type="button"
        onClick={() => {
          pad.current?.getContext("2d")?.clearRect(0, 0, 560, 235);
          set("");
        }}
      >
        Clear signature
      </button>
    </>
  );
}
