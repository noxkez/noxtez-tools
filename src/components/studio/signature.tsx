"use client";
import { useRef, useState, type PointerEvent } from "react";
import { inspectRaster } from "@/engine/raster";
import { Range, errorText } from "./common";
import type { Point } from "./pdf-actions";

type Stroke = Point[];
export type Ink = { data: string; aspect: number };
function trim(c: HTMLCanvasElement, removeWhite = false): Ink | undefined {
  const { width: w, height: h } = c;
  const pixels = c.getContext("2d")!.getImageData(0, 0, w, h),
    p = pixels.data;
  let left = w,
    top = h,
    right = -1,
    bottom = -1;
  for (let i = 0; i < p.length; i += 4) {
    if (removeWhite && Math.min(p[i], p[i + 1], p[i + 2]) > 225) p[i + 3] = 0;
    if (p[i + 3] < 16) continue;
    const x = (i / 4) % w,
      y = Math.floor(i / 4 / w);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (right - left < 4 || bottom - top < 1) return;
  const copy = document.createElement("canvas");
  copy.width = right - left + 9;
  copy.height = bottom - top + 9;
  copy.getContext("2d")!.putImageData(pixels, 4 - left, 4 - top);
  return {
    data: copy.toDataURL("image/png"),
    aspect: copy.width / copy.height,
  };
}

export function SignaturePad({
  dedicated,
  onInk,
  place,
  width,
  setWidth,
  signature,
}: {
  dedicated: boolean;
  onInk: (v: Ink | undefined) => void;
  place: () => void;
  width: number;
  setWidth: (n: number) => void;
  signature?: Ink;
}) {
  const [source, change] = useState("Draw"),
    [name, write] = useState(""),
    [color, choose] = useState("#15386c"),
    [weight, thickness] = useState(6);
  const strokes = useRef<Stroke[]>([]),
    future = useRef<Stroke[]>([]),
    pen = useRef<number | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null),
    picker = useRef<HTMLInputElement>(null);
  const original = useRef<HTMLCanvasElement | null>(null),
    request = useRef(0);
  const [issue, warn] = useState(""),
    [clearPaper, removePaper] = useState(true);
  function refresh(
    mode = source,
    value = name,
    ink = color,
    size = weight,
    remove = clearPaper,
  ) {
    const c = canvas.current!,
      ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = ctx.strokeStyle = ink;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.lineWidth = size;
    warn("");
    if (mode === "Upload" && original.current) {
      const photo = original.current;
      const k = Math.min(c.width / photo.width, c.height / photo.height);
      ctx.drawImage(
        photo,
        (c.width - photo.width * k) / 2,
        (c.height - photo.height * k) / 2,
        photo.width * k,
        photo.height * k,
      );
    } else if (mode === "Type") {
      ctx.font = "italic 144px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(value.trim(), c.width / 2, c.height / 2, c.width - 32);
    } else if (mode === "Draw") {
      for (const path of strokes.current) {
        ctx.beginPath();
        path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
    }
    const output = trim(c, mode === "Upload" && remove);
    onInk(output);
    if (
      !output &&
      ((mode === "Upload" && original.current) ||
        (mode === "Draw" && strokes.current.length))
    )
      warn("Add a visible stroke or use a darker image.");
  }
  function draw(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary || source !== "Draw") return;
    const c = e.currentTarget,
      b = c.getBoundingClientRect();
    const point: Point = [
      ((e.clientX - b.left) * c.width) / b.width,
      ((e.clientY - b.top) * c.height) / b.height,
    ];
    if (e.type === "pointerdown") {
      if (e.button !== 0 || pen.current !== null) return;
      c.setPointerCapture(e.pointerId);
      pen.current = e.pointerId;
      strokes.current.push([point]);
      future.current = [];
      warn("");
      onInk(undefined);
      return;
    }
    if (pen.current !== e.pointerId) return;
    const path = strokes.current.at(-1)!;
    if (e.type === "pointercancel" || e.type === "lostpointercapture") {
      strokes.current.pop();
      pen.current = null;
      refresh();
      return;
    }
    const ctx = c.getContext("2d")!;
    ctx.lineWidth = weight;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    const prev = path.at(-1)!;
    ctx.beginPath();
    ctx.moveTo(...prev);
    ctx.lineTo(...point);
    ctx.stroke();
    path.push(point);
    if (e.type === "pointerup") {
      pen.current = null;
      c.releasePointerCapture(e.pointerId);
      refresh();
    }
  }
  async function read(file: File) {
    const token = ++request.current;
    onInk(undefined);
    original.current = null;
    refresh();
    try {
      await inspectRaster(file);
      const bitmap = await createImageBitmap(file);
      try {
        if (token !== request.current || !canvas.current) return;
        const c = document.createElement("canvas"),
          k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
        c.width = Math.max(1, Math.round(bitmap.width * k));
        c.height = Math.max(1, Math.round(bitmap.height * k));
        c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
        original.current = c;
        refresh();
      } finally {
        bitmap.close();
      }
    } catch (e) {
      if (token === request.current) warn(errorText(e));
    }
  }
  return (
    <div className="signature-studio">
      <div className="mode-options">
        {["Draw", "Type", "Upload"].map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={m === source}
            onClick={() => {
              request.current++;
              change(m);
              refresh(m);
            }}
          >
            {m}
          </button>
        ))}
      </div>
      {source === "Type" && (
        <label className="field">
          Signature name
          <input
            maxLength={70}
            value={name}
            onChange={(e) => {
              write(e.target.value);
              refresh(source, e.target.value);
            }}
          />
        </label>
      )}
      {source === "Upload" && (
        <>
          <input
            ref={picker}
            type="file"
            aria-label="Signature image"
            hidden
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void read(f);
            }}
          />
          <button
            type="button"
            className="button button-outline"
            onClick={() => picker.current?.click()}
          >
            Choose image
          </button>
          <label>
            <input
              type="checkbox"
              checked={clearPaper}
              onChange={(e) => {
                removePaper(e.target.checked);
                refresh(source, name, color, weight, e.target.checked);
              }}
            />{" "}
            Remove white paper
          </label>
        </>
      )}
      <canvas
        ref={canvas}
        width={900}
        height={350}
        className="ink-pad signature-pad"
        aria-label={dedicated ? "Draw your signature" : "Signature pad"}
        onPointerDown={draw}
        onPointerMove={draw}
        onPointerUp={draw}
        onPointerCancel={draw}
        onLostPointerCapture={draw}
      />
      {source === "Draw" && (
        <div className="mode-options">
          {["Undo stroke", "Redo stroke"].map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                const a = i ? future : strokes,
                  b = i ? strokes : future;
                const path = a.current.pop();
                if (path) b.current.push(path);
                refresh();
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {source !== "Upload" && (
        <div className="ink-colors">
          {["#15386c", "#151515", "#6244c8", "#145236"].map((c) => (
            <button
              key={c}
              type="button"
              aria-label={"Use ink " + c}
              aria-pressed={color === c}
              style={{ background: c }}
              onClick={() => {
                choose(c);
                refresh(source, name, c);
              }}
            />
          ))}
        </div>
      )}
      {source === "Draw" && (
        <Range
          name="Pen thickness"
          min={3}
          max={16}
          value={weight}
          onChange={(n) => {
            thickness(n);
            refresh(source, name, color, n);
          }}
        />
      )}
      <Range
        name="Signature width"
        min={8}
        max={90}
        value={width}
        unit="%"
        onChange={setWidth}
      />
      {issue && <small role="alert">{issue}</small>}
      <button
        type="button"
        className="button button-primary"
        disabled={!signature}
        onClick={place}
      >
        Place signature
      </button>
      <small>
        Tap the document to position your signature, drag a box, or place it at
        the bottom right. Use Select to move or resize it.
      </small>
      <button
        type="button"
        className="button destructive"
        onClick={() => {
          request.current++;
          pen.current = null;
          original.current = null;
          strokes.current = [];
          future.current = [];
          write("");
          refresh(source, "");
        }}
      >
        Clear signature
      </button>
      <small>
        The pad is temporary. Remove a placed signature with Select or Undo.
        This visual mark has no digital certificate.
      </small>
    </div>
  );
}
