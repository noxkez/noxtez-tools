import { useEffect, useRef, type RefObject } from "react";
import { initialLook, renderFrame } from "@/engine/creative";

// Downsample the actual composited frame. Reading the whole source bitmap on
// each slider change can stall the UI on large mobile photos.
export function Histogram({
  source,
  revision,
}: {
  source: RefObject<HTMLCanvasElement | null>;
  revision: unknown;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let job = requestAnimationFrame(() => {
      job = requestAnimationFrame(() => {
        const input = source.current,
          output = canvas.current;
        if (!input?.width || !input.height || !output) return;
        const ctx = output.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.clearRect(0, 0, 384, 144);
        ctx.drawImage(input, 0, 0, 384, 144);
        const { data } = ctx.getImageData(0, 0, 384, 144);
        const bins = Array.from({ length: 3 }, () => new Float32Array(96));
        for (let i = 0; i < data.length; i += 4) {
          if (!data[i + 3]) continue;
          for (let c = 0; c < 3; c++)
            bins[c][Math.floor((data[i + c] * 96) / 256)] += data[i + 3] / 255;
        }
        const peak = Math.max(1, ...bins.flatMap((row) => Array.from(row)));
        ctx.clearRect(0, 0, 384, 144);
        bins.forEach((row, i) => {
          ctx.beginPath();
          ctx.moveTo(0, 144);
          row.forEach((v, x) =>
            ctx.lineTo(x * 4 + 2, 143 - 138 * Math.sqrt(v / peak)),
          );
          ctx.lineTo(384, 144);
          ctx.closePath();
          ctx.fillStyle = ["#fa3c28", "#249c6a", "#2174ed"][i];
          ctx.strokeStyle = ctx.fillStyle;
          ctx.globalAlpha = 0.36;
          ctx.fill();
          ctx.globalAlpha = 0.95;
          ctx.stroke();
        });
      });
    });
    return () => cancelAnimationFrame(job);
  }, [source, revision]);
  return (
    <figure className="pearl-hist">
      <canvas
        ref={canvas}
        width="384"
        height="144"
        aria-label="Estimated RGB distribution in the current preview"
      />
      <figcaption>
        <span>Red</span>
        <span>Green</span>
        <span>Blue</span>
      </figcaption>
    </figure>
  );
}

export function LookStrip({
  image,
  presets,
  apply,
  values,
  disabled,
}: {
  image: ImageBitmap;
  presets: Record<string, number[]>;
  apply: (values: number[]) => void;
  values: number[];
  disabled: boolean;
}) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const canvases = strip.current?.querySelectorAll("canvas");
    if (!canvases || !image.width) return;
    const scale = Math.min(190 / image.width, 130 / image.height);
    // Reuse one small bitmap for every look, including on very large photos.
    const sample = document.createElement("canvas");
    sample.width = Math.max(1, Math.round(image.width * scale));
    sample.height = Math.max(1, Math.round(image.height * scale));
    sample
      .getContext("2d")
      ?.drawImage(image, 0, 0, sample.width, sample.height);
    canvases.forEach((canvas, i) => {
      canvas.width = sample.width;
      canvas.height = sample.height;
      const ctx = canvas.getContext("2d");
      if (ctx)
        renderFrame(
          ctx,
          sample,
          sample.width,
          sample.height,
          { ...initialLook, values: Object.values(presets)[i] },
          0,
        );
    });
  }, [image, presets]);
  return (
    <div
      ref={strip}
      className="look-strip"
      role="group"
      aria-label="Photo looks"
    >
      {Object.entries(presets).map(([name, preset]) => (
        <button
          key={name}
          type="button"
          disabled={disabled}
          aria-pressed={values.every((v, i) => preset[i] === v)}
          onClick={() => apply(preset)}
        >
          <canvas aria-hidden="true" />
          {name}
        </button>
      ))}
    </div>
  );
}
