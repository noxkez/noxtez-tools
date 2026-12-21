"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import { inspectRaster } from "@/engine/raster";
import { exportPicture } from "@/engine/creative";
import { Color, Range, save, errorText, type EditorProps } from "./common";
export default function Collage({ files, openFile }: EditorProps) {
  const target = useRef<HTMLCanvasElement>(null);
  const [order, set] = useState(() => files.map((_, i) => i)),
    [selected, pick] = useState(0);
  const [columns, cols] = useState(Math.min(2, files.length)),
    [gap, space] = useState(18),
    [color, tint] = useState("#ffffff");
  const [shape, ratio] = useState(1),
    [fit, contain] = useState(false),
    [format, choose] = useState("PNG");
  const [issue, warn] = useState(""),
    [busy, lock] = useState(true);
  useEffect(() => {
    let closed = false;
    lock(true);
    warn("");
    const timer = setTimeout(
      () =>
        void (async () => {
          const canvas = target.current!,
            ctx = canvas.getContext("2d")!;
          const width = (canvas.width = 1800),
            height = (canvas.height = Math.round(width / shape));
          const count = Math.min(columns, order.length),
            rows = Math.ceil(order.length / count);
          const w = (width - (count + 1) * gap) / count,
            h = (height - (rows + 1) * gap) / rows;
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, width, height);
          for (const [i, index] of order.entries()) {
            if (closed) return;
            await inspectRaster(files[index]);
            const bitmap = await createImageBitmap(files[index]);
            try {
              if (closed) return;
              const x = gap + (i % count) * (w + gap),
                y = gap + Math.floor(i / count) * (h + gap),
                k = (fit ? Math.min : Math.max)(
                  w / bitmap.width,
                  h / bitmap.height,
                );
              const dw = bitmap.width * k,
                dh = bitmap.height * k;
              ctx.save();
              ctx.beginPath();
              ctx.rect(x, y, w, h);
              ctx.clip();
              ctx.drawImage(bitmap, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
              ctx.restore();
            } finally {
              bitmap.close();
            }
          }
        })()
          .catch((e) => {
            if (!closed) warn(errorText(e));
          })
          .finally(() => {
            if (!closed) lock(false);
          }),
      80,
    );
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, [files, order, columns, gap, color, shape, fit]);
  function move(i: number) {
    const next = order.slice();
    next.splice(i, 0, next.splice(selected, 1)[0]);
    set(next);
    pick(i);
  }
  return (
    <div className="creative">
      <div className="editor-tools">
        <button onClick={openFile}>
          <Plus size={16} />
          Add photos
        </button>
        {["Square", "Landscape", "Portrait", "Story"].map((label, i) => (
          <button
            aria-pressed={shape === [1, 16 / 9, 4 / 5, 9 / 16][i]}
            key={label}
            onClick={() => ratio([1, 16 / 9, 4 / 5, 9 / 16][i])}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="creative-layout">
        <div className="artboard">
          <canvas ref={target} aria-label="Collage preview" />
        </div>
        <div className="inspector">
          <h2>Layout</h2>
          <Range
            name="Columns"
            value={columns}
            min={1}
            max={Math.max(1, Math.min(6, order.length))}
            onChange={cols}
          />
          <Range name="Spacing" value={gap} max={48} onChange={space} />
          <Color name="Background" value={color} onChange={tint} />
          <label>
            <input
              type="checkbox"
              checked={fit}
              onChange={() => contain(!fit)}
            />{" "}
            Fit entire photos
          </label>
          <label className="field">
            Photo
            <select value={selected} onChange={(e) => pick(+e.target.value)}>
              {order.map((n, i) => (
                <option key={n} value={i}>
                  {i + 1}. {files[n].name}
                </option>
              ))}
            </select>
          </label>
          <div className="visual-row">
            <button
              className="button button-outline"
              disabled={!selected}
              onClick={() => move(selected - 1)}
            >
              Earlier
            </button>
            <button
              className="button button-outline"
              disabled={selected >= order.length - 1}
              onClick={() => move(selected + 1)}
            >
              Later
            </button>
          </div>
          <button
            className="button destructive"
            disabled={order.length < 2}
            onClick={() => {
              set(order.filter((_, i) => i !== selected));
              pick(0);
            }}
          >
            <Trash2 size={18} />
            Remove tile
          </button>
          <button
            className="button button-outline"
            onClick={() => {
              set(files.map((_, i) => i));
              pick(0);
            }}
          >
            Restore layout
          </button>
          <label className="field">
            Format
            <select value={format} onChange={(e) => choose(e.target.value)}>
              <option>PNG</option>
              <option>JPEG</option>
              <option>WebP</option>
              <option>BMP</option>
            </select>
          </label>
          {issue && <p role="alert">{issue}</p>}
        </div>
      </div>
      <div className="editor-footer">
        <span>{order.length} photos</span>
        <button
          className="button button-primary"
          disabled={busy || !!issue}
          onClick={() =>
            void exportPicture(target.current!, format, 92)
              .then((blob) => save("collage." + format.toLowerCase(), blob))
              .catch((e) => warn(errorText(e)))
          }
        >
          <Download size={17} />
          Download {format}
        </button>
      </div>
    </div>
  );
}
