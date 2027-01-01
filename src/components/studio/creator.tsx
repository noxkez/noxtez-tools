"use client";
import { useRef, useState, useEffect } from "react";
import { Download, Package, ImagePlus, Trash2 } from "lucide-react";
import { inspectRaster } from "@/engine/raster";
import { save, Copy, errorText } from "./common";
import { OutputName, namedFile } from "../output-name";
import { useCatalog } from "../catalog-context";
const sizes = [
  ["Video thumbnail", 1280, 720],
  ["Square post", 1080, 1080],
  ["Story or reel", 1080, 1920],
  ["Portrait post", 1080, 1350],
] as const;
const themes = [
  ["Dusk", "#342078", "#8962f6", "#ffbc61"],
  ["Orbit", "#12182d", "#434c9e", "#c9bcff"],
  ["Bloom", "#641446", "#d13e72", "#ffd773"],
];
export default function Creator() {
  const [size, resize] = useState(0),
    [theme, tint] = useState(0),
    [title, write] = useState("A fresh perspective"),
    [brand, credit] = useState("STUDIO NOTES"),
    [caption, compose] = useState(""),
    [script, draft] = useState(""),
    [date, plan] = useState(""),
    [name, rename] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [photo, setPhoto] = useState<ImageBitmap>(),
    [focus, setFocus] = useState(50),
    [align, position] = useState("Bottom");
  const canvas = useRef<HTMLCanvasElement>(null),
    picker = useRef<HTMLInputElement>(null);
  const catalog = useCatalog();
  const [label, w, h] = sizes[size];
  useEffect(() => () => photo?.close(), [photo]);
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    const [, base, mid, glow] = themes[theme];
    const gradient = ctx.createLinearGradient(0, h, w, 0);
    gradient.addColorStop(0, base);
    gradient.addColorStop(0.64, mid);
    gradient.addColorStop(1, glow);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    if (photo) {
      const scale = Math.max(w / photo.width, h / photo.height);
      ctx.drawImage(
        photo,
        ((w - photo.width * scale) * focus) / 100,
        ((h - photo.height * scale) * focus) / 100,
        photo.width * scale,
        photo.height * scale,
      );
    } else {
      for (let i = 0; i < 4; i++) {
        const x = w * (0.8 - i * 0.15),
          y = h * (0.34 + i * 0.19),
          r = Math.min(w, h) * (0.35 + i * 0.07);
        const sphere = ctx.createRadialGradient(
          x + r * 0.5,
          y - r * 0.66,
          0,
          x,
          y,
          r,
        );
        sphere.addColorStop(0, glow);
        sphere.addColorStop(0.42, mid);
        sphere.addColorStop(1, base);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fillStyle = sphere;
        ctx.fill();
      }
    }
    const veil = ctx.createLinearGradient(0, 0, 0, h);
    veil.addColorStop(0, "#09062260");
    veil.addColorStop(0.35, "#09062230");
    veil.addColorStop(1, "#090622cd");
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "#05001e70";
    ctx.shadowBlur = 12;
    ctx.font = "bold " + w * 0.026 + "px sans-serif";
    ctx.fillText(brand, w * 0.065, h * 0.115, w * 0.85);
    let n = w * 0.103,
      lines: string[] = [];
    do {
      lines = [];
      ctx.font = "900 " + n + "px sans-serif";
      let current = "";
      for (const word of title.trim().split(/\s+/)) {
        const next = (current + " " + word).trim();
        if (current && ctx.measureText(next).width > w * 0.86) {
          lines.push(current);
          current = word;
        } else current = next;
      }
      lines.push(current);
      if (lines.length * n * 1.08 < h * 0.58) break;
      n *= 0.91;
    } while (n > 16);
    const y =
      align === "Bottom"
        ? h * 0.865 - (lines.length - 1) * n * 1.08
        : h * 0.52 - (lines.length - 1) * n * 0.54 + n * 0.3;
    lines.forEach((line, i) =>
      ctx.fillText(line, w * 0.065, y + i * n * 1.08, w * 0.86),
    );
    ctx.shadowBlur = 0;
  }, [w, h, photo, theme, title, brand, align, focus]);
  async function open(file?: File) {
    if (!file) return;
    wait(true);
    warn("");
    try {
      await inspectRaster(file);
      setPhoto(await createImageBitmap(file));
    } catch (e) {
      warn(errorText(e));
    } finally {
      wait(false);
    }
  }
  async function deliver(kit: boolean) {
    wait(true);
    warn("");
    try {
      const png = await new Promise<Blob>((resolve, reject) =>
        canvas.current!.toBlob((b) =>
          b ? resolve(b) : reject(Error("Cover export failed.")),
        ),
      );
      if (!kit) {
        save(namedFile(name, "cover.png"), png);
        return;
      }
      const { zipSync, strToU8 } = await import("fflate");
      const zip = zipSync(
        {
          "cover.png": new Uint8Array(await png.arrayBuffer()),
          "caption.txt": strToU8(caption),
          "script.txt": strToU8(script),
          "brief.json": strToU8(
            JSON.stringify(
              {
                title,
                brand,
                plannedDate: date,
                format: label,
                width: w,
                height: h,
                theme: themes[theme][0],
              },
              null,
              2,
            ),
          ),
        },
        { level: 1 },
      );
      save(
        namedFile(name, "publishing-kit.zip"),
        new Blob([new Uint8Array(zip)], { type: "application/zip" }),
      );
    } catch (e) {
      warn(errorText(e));
    } finally {
      wait(false);
    }
  }
  const words = script.match(/\S+/g)?.length || 0;
  return (
    <div className="local-desk">
      <div className="creator-grid">
        <div className="creator-stage">
          <canvas ref={canvas} width={w} height={h} aria-label="Live cover" />
          <small>
            {w} × {h} px · {label}
          </small>
        </div>
        <div className="creator-controls">
          <label>
            Canvas
            <select value={size} onChange={(e) => resize(+e.target.value)}>
              {sizes.map(([s], i) => (
                <option value={i} key={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            Headline
            <input
              value={title}
              maxLength={100}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <label>
            Brand or series
            <input
              value={brand}
              maxLength={55}
              onChange={(e) => credit(e.target.value)}
            />
          </label>
          <div className="desk-row">
            <label>
              Placement
              <select value={align} onChange={(e) => position(e.target.value)}>
                <option>Bottom</option>
                <option>Center</option>
              </select>
            </label>
            {!photo && (
              <label>
                Palette
                <select value={theme} onChange={(e) => tint(+e.target.value)}>
                  {themes.map(([t], i) => (
                    <option value={i} key={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <input
            ref={picker}
            hidden
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label="Cover image"
            onChange={(e) => {
              void open(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div className="desk-row">
            <button
              className="button button-outline"
              disabled={busy}
              onClick={() => picker.current?.click()}
            >
              <ImagePlus size={18} />
              {photo ? "Replace photo" : "Add photo"}
            </button>
            {photo && (
              <button
                className="button destructive"
                disabled={busy}
                onClick={() => setPhoto(undefined)}
              >
                <Trash2 size={16} />
                Remove photo
              </button>
            )}
          </div>
          {photo && (
            <label>
              Crop position
              <input
                type="range"
                value={focus}
                onChange={(e) => setFocus(+e.target.value)}
              />
            </label>
          )}
        </div>
      </div>
      <div className="creator-notes">
        <section>
          <label>
            Caption
            <textarea
              rows={5}
              placeholder="What should your audience know?"
              value={caption}
              maxLength={10000}
              onChange={(e) => compose(e.target.value)}
            />
          </label>
          <div className="desk-row">
            <small>{caption.length} characters</small>
            <Copy text={caption} label="Copy caption" />
          </div>
        </section>
        <section>
          <label>
            Video script
            <textarea
              rows={5}
              placeholder="Hook, story, call to action"
              value={script}
              maxLength={60000}
              onChange={(e) => draft(e.target.value)}
            />
          </label>
          <small>
            {words} words · about {Math.ceil((words * 60) / 145)}s at 145
            words/min
          </small>
        </section>
      </div>
      <div className="desk-delivery">
        <OutputName value={name} set={rename} example="publishing-kit" />
        <label>
          Planned date
          <input
            type="date"
            value={date}
            onChange={(e) => plan(e.target.value)}
          />
        </label>
        <button
          disabled={busy}
          className="button button-outline"
          onClick={() => deliver(false)}
        >
          <Download size={16} />
          Save PNG
        </button>
        <button
          disabled={busy}
          className="button button-primary"
          onClick={() => deliver(true)}
        >
          <Package size={17} />
          Save kit ZIP
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <small>
        Save your kit before leaving. The ZIP includes your cover, caption,
        script and brief. Nothing is scheduled or posted.
      </small>
      <div className="desk-row">
        {[
          "photo-editor",
          "video-editor",
          "subtitle-studio",
          "image-collage",
          "image-compress",
        ].map((id) => {
          const t = catalog.find((t) => t.id === id);
          return t ? (
            <a
              href={"/tools/" + id}
              target="_blank"
              rel="noopener"
              className="button button-outline"
              key={id}
            >
              {t.title}
            </a>
          ) : null;
        })}
      </div>
    </div>
  );
}
