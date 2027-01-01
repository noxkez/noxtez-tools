import { bitmapFile } from "./bitmap";
import { paintLayers, type Overlay } from "./overlay";
export const initialLook = {
  layers: [] as Overlay[],
  vignette: 0,
  values: [100, 100, 100, 0, 0],
  mono: 0,
  angle: 0,
  flip: false,
  vertical: false,
  ratio: 0,
  panX: 50,
  panY: 50,
  zoom: 100,
  text: "",
  x: 50,
  y: 84,
  color: "#ffffff",
  size: 7,
};
export type Look = typeof initialLook;
export function frameBounds(w: number, h: number, e: Look) {
  const rotated = e.angle % 180 !== 0;
  const aspect = e.ratio ? (rotated ? 1 / e.ratio : e.ratio) : w / h;
  const sw = Math.max(1, Math.round((Math.min(w, h * aspect) * 100) / e.zoom));
  const sh = Math.max(1, Math.round((Math.min(h, w / aspect) * 100) / e.zoom));
  return {
    sw,
    sh,
    sx: ((w - sw) * e.panX) / 100,
    sy: ((h - sh) * e.panY) / 100,
    width: rotated ? sh : sw,
    height: rotated ? sw : sh,
  };
}
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  w: number,
  h: number,
  look: Look,
  time = 0,
) {
  const { width, height } = ctx.canvas;
  const { sw, sh, sx, sy } = frameBounds(w, h, look),
    rotated = look.angle % 180 !== 0;
  const [a, b, c, d, e] = look.values;
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.translate(width / 2, height / 2);
  ctx.scale(look.flip ? -1 : 1, look.vertical ? -1 : 1);
  ctx.rotate((look.angle * Math.PI) / 180);
  ctx.filter =
    "brightness(" +
    a +
    "%) contrast(" +
    b +
    "%) saturate(" +
    c +
    "%) hue-rotate(" +
    d +
    "deg) sepia(" +
    e +
    "%) grayscale(" +
    look.mono +
    "%)";
  const dw = rotated ? height : width,
    dh = rotated ? width : height;
  ctx.drawImage(image, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
  if (look.vignette > 0) {
    const radius = Math.hypot(width, height) / 2;
    const shade = ctx.createRadialGradient(
      width / 2,
      height / 2,
      radius * 0.34,
      width / 2,
      height / 2,
      radius,
    );
    shade.addColorStop(0, "transparent");
    shade.addColorStop(1, "rgba(0,0,0," + look.vignette / 100 + ")");
    ctx.save();
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
  if (!look.text.trim()) return paintLayers(ctx, look.layers, time);
  const fs = Math.max(1, (Math.min(width, height) * look.size) / 100);
  ctx.save();
  ctx.font = "700 " + fs + "px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = look.color;
  ctx.shadowColor = "#000c";
  ctx.shadowBlur = fs * 0.14;
  ctx.shadowOffsetY = fs * 0.04;
  const lines = look.text.split("\n").slice(0, 8);
  lines.forEach((line, i) =>
    ctx.fillText(
      line,
      (width * look.x) / 100,
      (height * look.y) / 100 + (i - (lines.length - 1) / 2) * fs * 1.14,
      width * 0.96,
    ),
  );
  ctx.restore();
  paintLayers(ctx, look.layers, time);
}
export async function exportPicture(
  canvas: HTMLCanvasElement,
  format: string,
  quality: number,
) {
  if (format === "BMP")
    return bitmapFile(canvas.getContext("2d")!, canvas.width, canvas.height);
  let source = canvas;
  const mime =
    format === "JPEG"
      ? "image/jpeg"
      : format === "WebP"
        ? "image/webp"
        : "image/png";
  if (format === "JPEG") {
    source = document.createElement("canvas");
    source.width = canvas.width;
    source.height = canvas.height;
    const c = source.getContext("2d")!;
    c.fillStyle = "#fff";
    c.fillRect(0, 0, source.width, source.height);
    c.drawImage(canvas, 0, 0);
  }
  return new Promise<Blob>((resolve, reject) =>
    source.toBlob(
      (blob) =>
        blob?.type === mime
          ? resolve(blob)
          : reject(
              Error(
                "Your browser could not export this format. Try PNG or reduce the resolution.",
              ),
            ),
      mime,
      quality / 100,
    ),
  );
}
