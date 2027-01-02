import { Color, Range } from "./common";
import { newOverlay, type Overlay } from "@/engine/overlay";
import { MoveUp, MoveRight, Maximize } from "lucide-react";

type Props = {
  layers: Overlay[];
  active: number;
  select: (id: number) => void;
  update: (layers: Overlay[], key?: string) => void;
  duration: number;
  start: number;
  end: number;
  time: number;
  preview?: (start: number) => void;
};
export function LayerPanel({
  layers,
  active,
  select,
  update,
  duration,
  start,
  end,
  time,
  preview,
}: Props) {
  const i = layers.findIndex((l) => l.id === active);
  const layer = layers[i];
  const id = Math.max(0, ...layers.map((l) => l.id)) + 1;
  const add = (l: Overlay) => {
    update([...layers, l]);
    select(l.id);
  };
  function patch(change: Partial<Overlay>, key?: string) {
    update(
      layers.map((l) => (l === layer ? { ...l, ...change } : l)),
      key ? "layer" + active + key : "",
    );
  }
  function move(step: number) {
    const stack = [...layers];
    [stack[i + step], stack[i]] = [stack[i], stack[i + step]];
    update(stack);
  }
  return (
    <>
      <div className="pro-controls">
        {(["Title", "Box", "Ellipse"] as const).map((kind) => (
          <button
            className="button button-outline"
            key={kind}
            disabled={
              layers.length >= 16 ||
              (duration > 0 && !(start >= 0 && start < end && end <= duration))
            }
            onClick={() =>
              add(
                newOverlay(id, kind, duration ? start : 0, duration ? end : 1),
              )
            }
          >
            Add {kind.toLowerCase()}
          </button>
        ))}
      </div>
      <small>
        {layers.length} / 16 overlays · Drag on the preview to position the
        selected layer.
      </small>
      <div className="layer-list">
        {[...layers].reverse().map((l) => (
          <button
            key={l.id}
            aria-pressed={active === l.id}
            onClick={() => select(l.id)}
          >
            <span style={{ background: l.color }} />
            {l.kind} {l.id} {l.hidden ? "· Hidden" : ""}
          </button>
        ))}
      </div>
      {layer && (
        <>
          <div className="pro-controls">
            <button
              className="button button-outline"
              disabled={i === layers.length - 1}
              onClick={() => move(1)}
            >
              Raise
            </button>
            <button
              className="button button-outline"
              disabled={i === 0}
              onClick={() => move(-1)}
            >
              Lower
            </button>
            <button
              className="button button-outline"
              onClick={() => patch({ hidden: !layer.hidden })}
            >
              {layer.hidden ? "Show layer" : "Hide layer"}
            </button>
            <button
              className="button button-outline"
              disabled={layers.length >= 16}
              onClick={() =>
                add({
                  ...layer,
                  id,
                  x: Math.min(100, layer.x + 4),
                  y: Math.min(100, layer.y + 4),
                })
              }
            >
              Duplicate
            </button>
          </div>
          {layer.kind === "Title" ? (
            <>
              <label className="field">
                Layer text
                <textarea
                  rows={2}
                  maxLength={500}
                  value={layer.text}
                  onChange={(e) => patch({ text: e.target.value }, "text")}
                />
              </label>
              <Range
                name="Type size"
                min={1}
                max={40}
                value={layer.size}
                onChange={(size) => patch({ size }, "size")}
              />
            </>
          ) : (
            <>
              <Range
                name="Layer width"
                min={1}
                unit="%"
                value={layer.width}
                onChange={(width) => patch({ width }, "width")}
              />
              <Range
                name="Layer height"
                min={1}
                unit="%"
                value={layer.height}
                onChange={(height) => patch({ height }, "height")}
              />
            </>
          )}
          <Color
            name="Layer color"
            value={layer.color}
            onChange={(color) => patch({ color }, "color")}
          />
          <label>
            <input
              type="checkbox"
              checked={layer.outline}
              onChange={(e) => patch({ outline: e.target.checked })}
            />{" "}
            Outline
          </label>
          <Range
            name="Opacity"
            unit="%"
            value={layer.opacity}
            onChange={(opacity) => patch({ opacity }, "opacity")}
          />
          <Range
            name="Angle"
            unit="°"
            min={-180}
            max={180}
            value={layer.turn}
            onChange={(turn) => patch({ turn }, "turn")}
          />
          <Range
            name="Position X"
            value={layer.x}
            onChange={(x) => patch({ x }, "x")}
          />
          <Range
            name="Position Y"
            value={layer.y}
            onChange={(y) => patch({ y }, "y")}
          />
          {duration > 0 && (
            <>
              <strong>Motion</strong>
              <div className="motion-picks">
                {(
                  [
                    ["Drift", MoveRight],
                    ["Zoom", Maximize],
                    ["Rise", MoveUp],
                  ] as const
                ).map(([name, Icon]) => (
                  <button
                    type="button"
                    key={name}
                    aria-pressed={layer.entrance === name}
                    onClick={() => {
                      const entrance =
                        layer.entrance === name ? undefined : name;
                      patch({ entrance });
                      if (entrance) preview?.(layer.from);
                    }}
                  >
                    <Icon size={21} />
                    {name}
                  </button>
                ))}
              </div>
              {layer.entrance && (
                <svg
                  className="motion-curve"
                  role="img"
                  aria-label="Ease out curve"
                  viewBox="0 0 200 65"
                >
                  <path
                    d="M5 60C68.33 5 131.67 5 195 5"
                    stroke="currentColor"
                    strokeWidth="2"
                    fill="none"
                  />
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                    <circle
                      key={t}
                      cx={5 + 190 * t}
                      cy={5 + 55 * (1 - t) ** 3}
                      r="3.5"
                      fill="var(--surface)"
                      stroke="currentColor"
                    />
                  ))}
                </svg>
              )}
              <strong>Animation · source seconds</strong>
              {(time < layer.from || time > layer.until) && (
                <small>Outside this layer’s time range.</small>
              )}
              <Range
                name="Layer start"
                value={layer.from}
                max={Math.max(0, layer.until - 0.01)}
                step={0.01}
                onChange={(from) => patch({ from }, "from")}
              />
              <Range
                name="Layer end"
                value={layer.until}
                min={Math.min(duration, layer.from + 0.01)}
                max={duration}
                step={0.01}
                onChange={(until) => patch({ until }, "until")}
              />
              <Range
                name="Fade in and out"
                min={0}
                max={5}
                step={0.05}
                unit="s"
                value={layer.fade}
                onChange={(fade) => patch({ fade }, "fade")}
              />
              <Range
                name="Travel X"
                min={-100}
                unit="%"
                value={layer.motionX}
                onChange={(motionX) => patch({ motionX }, "mx")}
              />
              <Range
                name="Travel Y"
                min={-100}
                unit="%"
                value={layer.motionY}
                onChange={(motionY) => patch({ motionY }, "my")}
              />
            </>
          )}
          <button
            className="button destructive"
            onClick={() => {
              const next = layers.filter((l) => l !== layer);
              update(next);
              select(next.at(-1)?.id ?? 0);
            }}
          >
            Delete layer
          </button>
        </>
      )}
    </>
  );
}
