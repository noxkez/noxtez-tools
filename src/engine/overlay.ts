export type Overlay = {
  id: number;
  kind: "Title" | "Box" | "Ellipse";
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  size: number;
  turn: number;
  color: string;
  opacity: number;
  hidden: boolean;
  outline: boolean;
  from: number;
  until: number;
  fade: number;
  motionX: number;
  motionY: number;
  entrance?: "Drift" | "Zoom" | "Rise";
};

export function newOverlay(
  id: number,
  kind: Overlay["kind"],
  from: number,
  until: number,
): Overlay {
  return {
    id,
    kind,
    text: "Your title",
    x: 50,
    y: 50,
    width: 36,
    height: 22,
    size: 9,
    turn: 0,
    color: kind === "Title" ? "#ffffff" : "#2864ff",
    opacity: 100,
    hidden: false,
    outline: false,
    from,
    until,
    fade: 0,
    motionX: 0,
    motionY: 0,
  };
}

export function pose(layer: Overlay, time: number) {
  const { from, until, fade, x, y, motionX, motionY } = layer;
  if (layer.hidden || time < from || time > until || until <= from) return null;
  const t = (time - from) / (until - from);
  const ramp = Math.min(fade, (until - from) / 2);
  const opacity =
    (layer.opacity / 100) *
    (ramp ? Math.min(1, (time - from) / ramp, (until - time) / ramp) : 1);
  const progress = Math.min(1, (time - from) / Math.min(.65, (until - from) / 2));
  const offset = (1 - progress) ** 3;
  return {
    x: x + motionX * t - (layer.entrance === "Drift" ? 26 * offset : 0),
    y: y + motionY * t + (layer.entrance === "Rise" ? 23 * offset : 0),
    opacity: layer.entrance ? opacity * (1 - offset) : opacity,
  };
}

export function paintLayers(
  ctx: CanvasRenderingContext2D,
  layers: Overlay[],
  time: number,
) {
  const { width: w, height: h } = ctx.canvas;
  const unit = Math.min(w, h) / 100;
  for (const layer of layers) {
    const pos = pose(layer, time);
    if (!pos || !pos.opacity) continue;
    ctx.save();
    ctx.translate((pos.x * w) / 100, (pos.y * h) / 100);
    if (layer.entrance === "Zoom") {
      const progress = Math.min(1, (time - layer.from) / Math.min(.65, (layer.until - layer.from) / 2));
      const scale = 1 - .7 * (1 - progress) ** 3;
      ctx.scale(scale, scale);
    }
    ctx.rotate((layer.turn * Math.PI) / 180);
    ctx.globalAlpha = pos.opacity;
    ctx.fillStyle = ctx.strokeStyle = layer.color;
    ctx.lineWidth = Math.max(1, unit * 0.9);
    if (layer.kind === "Title") {
      const size = unit * layer.size;
      ctx.font = "bold " + size + "px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "#0009";
      ctx.shadowBlur = size * 0.12;
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = size * 0.1;
      ctx.lineJoin = "round";
      const lines = layer.text.split("\n").slice(0, 8);
      lines.forEach((line, i) => {
        const y = (i - (lines.length - 1) / 2) * size * 1.17;
        if (layer.outline) ctx.strokeText(line, 0, y, w * 0.96);
        ctx.fillText(line, 0, y, w * 0.96);
      });
    } else {
      const rw = (w * layer.width) / 200,
        rh = (h * layer.height) / 200;
      ctx.beginPath();
      if (layer.kind === "Box") ctx.rect(-rw, -rh, 2 * rw, 2 * rh);
      else ctx.ellipse(0, 0, rw, rh, 0, 0, 2 * Math.PI);
      if (layer.outline) ctx.stroke();
      else ctx.fill();
    }
    ctx.restore();
  }
}
