"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  Undo2,
  Redo2,
  SlidersHorizontal,
  Crop,
  Type,
  Palette,
  FolderOpen,
  Download,
  Play,
  Pause,
  Camera,
  FlipHorizontal,
  RotateCw,
  Volume2,
  VolumeX,
  Scissors,
  Layers,
} from "lucide-react";
import { LayerPanel } from "./layer-panel";
import { Filmstrip } from "./filmstrip";
import { Histogram, LookStrip } from "./photo-feedback";
import {
  initialLook,
  type Look,
  frameBounds,
  renderFrame,
  exportPicture,
} from "@/engine/creative";
import { inspectRaster } from "@/engine/raster";
import {
  planVideo,
  canEncodeVideo,
  type Container,
  encodeLocalVideo,
  type VideoQuality,
  type VideoResolution,
} from "@/engine/video-transcode";
import { Range, Color, save, errorText, type EditorProps } from "./common";
import { readEditDraft, writeEditDraft, numberDraft } from "./edit-draft";
import {OutputName,namedFile} from "../output-name";
import { FileActions } from "../file-actions";

const presets: Record<string, number[]> = {
  Original: [100, 100, 100, 0, 0],
  Vivid: [105, 116, 142, 0, 0],
  Film: [108, 88, 86, 350, 22],
  Mono: [110, 125, 0, 0, 0],
  Portrait: [108, 94, 108, 0, 8],
  Vintage: [108, 102, 80, 345, 55],
};
const sections = [
  ["Adjust", SlidersHorizontal],
  ["Crop", Crop],
  ["Looks", Palette],
  ["Text", Type],
  ["Layers", Layers],
  ["Export", Download],
] as const;
const options = ["Brightness", "Contrast", "Saturation", "Hue", "Warmth"];
function recovered(key?: string) {
  const saved = readEditDraft(key),
    v = saved.values;
  return {
    ...initialLook,
    values: initialLook.values.map((d, i) =>
      numberDraft(
        Array.isArray(v) ? v[i] : d,
        0,
        i === 3 ? 360 : i === 4 ? 100 : 200,
        d,
      ),
    ),
  };
}
export default function MediaEditor({
  files,
  id,
  openFile,
  editDraftId,
}: EditorProps) {
  const movie = id === "video-editor";
  const [look, setLook] = useState(() => recovered(editDraftId));
  const [past, back] = useState<Look[]>([]),
    [future, forward] = useState<Look[]>([]);
  const [filename,rename]=useState("");
  const [section, setSection] = useState("Adjust");
  const [layerId, selectLayer] = useState(0);
  const [loop, setLoop] = useState(false);
  const drag = useRef<{
    id: number;
    left: number;
    top: number;
    x: number;
    y: number;
  } | null>(null);
  const [compare, compareTo] = useState(false);
  const [issue, warn] = useState(""),
    [busy, setBusy] = useState(false),
    [progress, report] = useState(0);
  const [dimensions, dim] = useState({ width: 0, height: 0 });
  const [photo, setPhoto] = useState<ImageBitmap>();
  const [format, choose] = useState("PNG"),
    [quality, setQuality] = useState(90),
    [factor, resize] = useState(100);
  const [container, containerFor] = useState<Container>("WebM");
  const [resolution, res] = useState<VideoResolution>(720),
    [profile, tune] = useState<VideoQuality>("balanced");
  const [duration, setDuration] = useState(0),
    [start, setStart] = useState(0),
    [end, setEnd] = useState(0);
  const [position, seek] = useState(0),
    [playing, play] = useState(false),
    [sound, toggle] = useState(false),
    [rate, speed] = useState(1);
  const [result, setResult] = useState<File>();
  const [resultUrl, url] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null),
    video = useRef<HTMLVideoElement>(null),
    image = useRef<ImageBitmap | null>(null),
    active = useRef<AbortController | null>(null);
  const undoTime = useRef({ key: "", at: 0 });

  function invalidate() {
    warn("");
    setResult(undefined);
  }
  function adjust(patch: Partial<Look>, key = "") {
    if (busy) return;
    compareTo(false);
    const prev = undoTime.current;
    if (!key || key !== prev.key || performance.now() - prev.at > 500)
      back((list) => [...list.slice(-39), look]);
    undoTime.current = { key, at: performance.now() };
    forward([]);
    invalidate();
    setLook((current) => ({ ...current, ...patch }));
  }
  function undo(reverse = false) {
    const list = reverse ? future : past;
    if (!list.length || busy) return;
    (reverse ? back : forward)((items) => [...items, look]);
    (reverse ? forward : back)((items) => items.slice(0, -1));
    setLook(list.at(-1)!);
    undoTime.current.key = "";
    invalidate();
  }
  useEffect(() => {
    if (!movie) writeEditDraft(editDraftId, { values: look.values });
  }, [editDraftId, movie, look.values]);
  useEffect(() => {
    let closed = false;
    const player = video.current;
    if (movie && player) {
      player.src = URL.createObjectURL(files[0]);
    } else
      void (async () => {
        await inspectRaster(files[0]);
        const source = await createImageBitmap(files[0]);
        if (closed) {
          source.close();
          return;
        }
        image.current = source;
        setPhoto(source);
        dim({ width: source.width, height: source.height });
      })().catch((e) => {
        if (!closed) warn(errorText(e));
      });
    return () => {
      closed = true;
      active.current?.abort();
      image.current?.close();
      image.current = null;
      if (player) {
        player.pause();
        URL.revokeObjectURL(player.src);
        player.removeAttribute("src");
        player.load();
      }
    };
  }, [files, movie]);
  useEffect(() => {
    if (!result) {
      url("");
      return;
    }
    const src = URL.createObjectURL(result);
    url(src);
    return () => URL.revokeObjectURL(src);
  }, [result]);
  const { width: w, height: h } = dimensions;
  const view = compare ? initialLook : look;
  const bounds = frameBounds(w || 1, h || 1, view);
  const render = useCallback(() => {
    const target = canvas.current,
      src = movie ? video.current : image.current;
    if (!target || !w || !h || !src || (movie && video.current!.readyState < 2))
      return;
    const box = frameBounds(w, h, view),
      scale = Math.min(1, 1800 / Math.max(box.width, box.height));
    const width = Math.max(1, Math.round(box.width * scale)),
      height = Math.max(1, Math.round(box.height * scale));
    if (target.width !== width || target.height !== height) {
      target.width = width;
      target.height = height;
    }
    renderFrame(
      target.getContext("2d")!,
      src,
      w,
      h,
      view,
      video.current?.currentTime ?? 0,
    );
  }, [movie, w, h, view]);
  useEffect(() => {
    let frame = 0;
    function paint() {
      const player = video.current;
      if (player && !busy && playing && player.currentTime >= end) {
        if (loop && start >= 0 && end > start) player.currentTime = start;
        else {
          player.pause();
          player.currentTime = Math.min(duration, Math.max(0, end));
        }
      }
      render();
      if (player && playing && !busy) frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [playing, render, busy, end, loop, start, duration]);
  function jump(time: number) {
    if (!video.current || busy) return;
    video.current.currentTime = Math.max(0, Math.min(time, duration));
    seek(video.current.currentTime);
  }
  async function togglePlay() {
    const v = video.current;
    if (!v || busy) return;
    if (!v.paused) {
      v.pause();
      return;
    }
    try {
      if (v.currentTime < start || v.currentTime >= end - 0.02) jump(start);
      v.playbackRate = rate;
      v.muted = !sound;
      await v.play();
    } catch (e) {
      warn(errorText(e));
    }
  }
  async function output(still = false) {
    if (!w || busy) return;
    const stop = new AbortController();
    active.current = stop;
    invalidate();
    setBusy(true);
    report(0);
    const player = video.current;
    player?.pause();
    compareTo(false);
    try {
      const box = frameBounds(w, h, look);
      const paint = (c: CanvasRenderingContext2D) =>
        renderFrame(
          c,
          player ?? image.current!,
          w,
          h,
          look,
          player?.currentTime ?? 0,
        );
      let blob: Blob, extension: string;
      if (movie && !still && player) {
        if (
          !Number.isFinite(start) ||
          !Number.isFinite(end) ||
          end > duration ||
          start < 0 ||
          end <= start
        )
          throw Error("Choose a start and end inside the video.");
        const down = Math.min(
          1,
          1920 / Math.max(box.width, box.height),
          1080 / Math.min(box.width, box.height),
        );
        const plan = planVideo(
          {
            width: Math.floor(box.width * down),
            height: Math.floor(box.height * down),
            seconds: (end - start) / rate,
          },
          { resolution, quality: profile, keepAudio: sound },
        );
        const encoded = await encodeLocalVideo(
          player,
          plan,
          stop.signal,
          report,
          { start, end, rate, paint, container },
        );
        blob = encoded.blob;
        extension = container.toLowerCase();
      } else {
        const full = document.createElement("canvas");
        full.width = Math.max(1, Math.round((box.width * factor) / 100));
        full.height = Math.max(1, Math.round((box.height * factor) / 100));
        if (full.width * full.height > 32000000)
          throw Error("Reduce the export dimensions first.");
        paint(full.getContext("2d")!);
        blob = await exportPicture(full, format, quality);
        extension = format.toLowerCase();
        full.width = full.height = 0;
      }
      if (stop.signal.aborted) return;
      const file = new File(
        [blob],
        namedFile(filename,(still ? "frame" : movie ? "edited-video" : "photo-editor") + "." + extension),
        { type: blob.type },
      );
      setResult(file);
      if (!movie || still) save(file.name, file);
    } catch (e) {
      if (!stop.signal.aborted) warn(errorText(e));
    } finally {
      active.current = null;
      setBusy(false);
      play(false);
    }
  }
  const reset = () =>
    adjust({ values: initialLook.values, vignette: 0, mono: 0 });
  return (
    <div
      className="creative"
      data-medium={movie ? "video" : "photo"}
      onKeyDown={(event) => {
        if (
          event.defaultPrevented ||
          busy ||
          event.altKey ||
          !(event.ctrlKey || event.metaKey) ||
          (event.target as HTMLElement).closest(
            "input,textarea,select,[contenteditable=true]",
          )
        )
          return;
        const key = event.key.toLowerCase();
        if (key === "z" || key === "y") {
          event.preventDefault();
          undo(key === "y" || event.shiftKey);
        }
      }}
    >
      <div className="editor-tools">
        <select className="creative-mode" aria-label="Editing panel" value={section} disabled={busy} onChange={e=>setSection(e.target.value)}>{sections.map(([name])=><option key={name}>{name}</option>)}</select>
        {sections.map(([name, Icon]) => (
          <button
            key={name}
            className="creative-section"
            type="button"
            disabled={busy}
            aria-pressed={name === section}
            onClick={() => setSection(name)}
          >
            <Icon size={17} />
            {name}
          </button>
        ))}
        <button
          disabled={busy}
          onClick={() => compareTo(!compare)}
        >
            <Layers size={17} />
          {compare?"Show edits":"View original"}
        </button>
        <button disabled={busy} onClick={openFile}>
          <FolderOpen size={17} />
          Replace
        </button>
      </div>
      <div className="creative-layout">
        <div className="creative-stage">
          <div className="artboard">
            {movie && (
              <video
                ref={video}
                playsInline
                preload="auto"
                className="frame-source"
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  if (!Number.isFinite(v.duration) || !v.videoWidth) {
                    warn("Choose a seekable video with a supported codec.");
                    return;
                  }
                  dim({ width: v.videoWidth, height: v.videoHeight });
                  setDuration(v.duration);
                  setEnd(Math.min(120, v.duration));
                }}
                onPlay={() => play(true)}
                onPause={() => play(false)}
                onLoadedData={render}
                onSeeked={render}
                onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
                onError={(e) => {
                  if (e.currentTarget.getAttribute("src"))
                    warn("This browser cannot decode this video.");
                }}
              />
            )}
            <canvas
              ref={canvas}
              aria-label={movie ? "Edited video preview" : "Photo preview"}
              style={{
                aspectRatio: bounds.width + "/" + bounds.height,
                cursor:
                  section === "Text"
                    ? "crosshair"
                    : section === "Layers"
                      ? "move"
                      : "default",
                touchAction:
                  section === "Layers" &&
                  look.layers.some((l) => l.id === layerId)
                    ? "none"
                    : "auto",
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d || d.id !== e.pointerId || busy || compare) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const clamp = (v: number) =>
                  Math.max(0, Math.min(100, Math.round(v)));
                const k = Math.min(
                  rect.width / bounds.width,
                  rect.height / bounds.height,
                );
                const x = clamp(
                  d.x + (100 * (e.clientX - d.left)) / (k * bounds.width),
                );
                const y = clamp(
                  d.y + (100 * (e.clientY - d.top)) / (k * bounds.height),
                );
                adjust(
                  {
                    layers: look.layers.map((l) =>
                      l.id === layerId ? { ...l, x, y } : l,
                    ),
                  },
                  "drag" + layerId,
                );
              }}
              onLostPointerCapture={() => {
                drag.current = null;
                undoTime.current.key = "";
              }}
              onPointerDown={(e) => {
                if (section === "Layers" && !busy && !compare && e.isPrimary) {
                  const l = look.layers.find((l) => l.id === layerId);
                  if (!l || l.hidden) return;
                  video.current?.pause();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = {
                    id: e.pointerId,
                    left: e.clientX,
                    top: e.clientY,
                    x: l.x,
                    y: l.y,
                  };
                  return;
                }
                if (section !== "Text" || busy || compare) return;
                const r = e.currentTarget.getBoundingClientRect(),
                  k = Math.min(
                    r.width / bounds.width,
                    r.height / bounds.height,
                  ),
                  x =
                    (e.clientX - r.left - r.width / 2) / (bounds.width * k) +
                    0.5,
                  y =
                    (e.clientY - r.top - r.height / 2) / (bounds.height * k) +
                    0.5;
                if (x >= 0 && x <= 1 && y >= 0 && y <= 1)
                  adjust({ x: Math.round(x * 100), y: Math.round(y * 100) });
              }}
            />
            {!w && !issue && <span role="status">Preparing preview…</span>}
          </div>
            {!movie && photo && section !== "Looks" && (
              <LookStrip image={photo} presets={presets} values={look.values} disabled={busy}
                apply={values => {compareTo(false);adjust({values,mono:0,vignette:0})}}/>
            )}
            {movie && (
              <fieldset className="timeline" disabled={!duration || busy}>
              <div className="visual-row">
                <button
                  type="button"
                  className="button button-outline"
                  onClick={togglePlay}
                >
                  {playing ? <Pause size={17} /> : <Play size={17} />}
                  {playing ? "Pause" : "Play"}
                </button>
                <span>
                  {position.toFixed(2)} / {duration.toFixed(2)} s
                </span>
                <button
                  className="button button-outline"
                  aria-pressed={sound}
                  onClick={() => {
                    toggle(!sound);
                    if (container === "MP4" && !canEncodeVideo(!sound, "MP4"))
                      containerFor("WebM");
                    if (video.current) video.current.muted = sound;
                    invalidate();
                  }}
                >
                  {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
                  {sound ? "Keep audio" : "Muted"}
                </button>
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => void output(true)}
                >
                  <Camera size={16} />
                  Save frame
                </button>
              </div>
              {duration > 0 && (
                <Filmstrip
                  file={files[0]}
                  duration={duration}
                  position={position}
                  start={start}
                  end={end}
                  jump={jump}
                />
              )}
              <input
                aria-label="Video playhead"
                type="range"
                min={0}
                max={duration}
                value={position}
                step=".01"
                onChange={(e) => jump(+e.target.value)}
                style={{
                  background:
                    "linear-gradient(90deg,var(--soft) " +
                    (start / (duration || 1)) * 100 +
                    "%,var(--accent) 0 " +
                    (end / (duration || 1)) * 100 +
                    "%,var(--soft) 0)",
                }}
              />
              <div className="trim-grid">
                <label>
                  Start (s)
                  <input
                    type="number"
                    step=".01"
                    min="0"
                    value={start}
                    onChange={(e) => {
                      setStart(+e.target.value);
                      invalidate();
                      jump(+e.target.value);
                    }}
                  />
                </label>
                <label>
                  End (s)
                  <input
                    type="number"
                    step=".01"
                    value={end}
                    onChange={(e) => {
                      setEnd(+e.target.value);
                      invalidate();
                      jump(+e.target.value);
                    }}
                  />
                </label>
                <label>
                  Speed
                  <select
                    value={rate}
                    onChange={(e) => {
                      speed(+e.target.value);
                      video.current!.playbackRate = +e.target.value;
                      invalidate();
                    }}
                  >
                    {[0.5, 0.75, 1, 1.25, 1.5, 2].map((n) => (
                      <option key={n} value={n}>
                        {n}×
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="visual-row">
                {["start", "end"].map((mark, i) => (
                  <button
                    key={mark}
                    className="button button-outline"
                    onClick={() => {
                      (i ? setEnd : setStart)(position);
                      invalidate();
                    }}
                  >
                    <Scissors size={16} />
                    Set {mark} here
                  </button>
                ))}
                <button
                  type="button"
                  className="button button-outline"
                  aria-pressed={loop}
                  onClick={() => setLoop(!loop)}
                >
                  Loop
                </button>
              </div>
            </fieldset>
          )}
        </div>
        <fieldset className="inspector" disabled={busy}>
          <h2>{section}</h2>
          {section === "Layers" && (
            <LayerPanel
              layers={look.layers}
              active={layerId}
              select={selectLayer}
              update={(layers, key) => adjust({ layers }, key)}
              duration={duration}
              time={position}
              preview={from=>{
                if(!video.current || from>=end)return;
                jump(Math.max(start,from));
                if(video.current.paused)void togglePlay();
              }}
              start={start}
              end={end}
            />
          )}
          {section === "Adjust" && (
            <>
              {!movie && photo && <Histogram source={canvas} revision={view}/>}
              {options.map((name, i) => (
                <Range
                  key={name}
                  name={name}
                  min={0}
                  max={i === 3 ? 360 : i === 4 ? 100 : 200}
                  value={look.values[i]}
                  onChange={(v) =>
                    adjust(
                      { values: look.values.map((n, j) => (i === j ? v : n)) },
                      name,
                    )
                  }
                />
              ))}
              <Range
                name="Vignette"
                value={look.vignette}
                onChange={(vignette) => adjust({ vignette }, "vignette")}
              />
              <Range
                name="Grayscale"
                value={look.mono}
                onChange={(mono) => adjust({ mono }, "mono")}
              />
              <button className="button button-outline" onClick={reset}>
                Reset controls
              </button>
            </>
          )}
          {section === "Looks" && (
            <div className="preset-list">
              {Object.entries(presets).map(([name, values]) => (
                <button
                  key={name}
                  className="button button-outline"
                  onClick={() => adjust({ values, mono: 0, vignette: 0 })}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          {section === "Crop" && (
            <>
              <label className="field">
                Aspect ratio
                <select
                  value={look.ratio}
                  onChange={(e) => adjust({ ratio: +e.target.value })}
                >
                  {["Original", "1:1", "4:3", "3:2", "16:9", "9:16", "4:5"].map(
                    (label, i) => (
                      <option
                        value={[0, 1, 4 / 3, 3 / 2, 16 / 9, 9 / 16, 4 / 5][i]}
                        key={label}
                      >
                        {label}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <Range
                name="Zoom"
                min={100}
                max={400}
                value={look.zoom}
                onChange={(zoom) => adjust({ zoom }, "zoom")}
              />
              <Range
                name="Horizontal position"
                value={look.panX}
                onChange={(panX) => adjust({ panX }, "panX")}
              />
              <Range
                name="Vertical position"
                value={look.panY}
                onChange={(panY) => adjust({ panY }, "panY")}
              />
              <button
                className="button button-outline"
                onClick={() => adjust({ angle: (look.angle + 90) % 360 })}
              >
                <RotateCw size={17} />
                Rotate 90°
              </button>
              <button
                className="button button-outline"
                onClick={() => adjust({ flip: !look.flip })}
              >
                <FlipHorizontal size={17} />
                Mirror
              </button>
              <button
                className="button button-outline"
                onClick={() => adjust({ vertical: !look.vertical })}
              >
                Flip vertically
              </button>
            </>
          )}
          {section === "Text" && (
            <>
              <label className="field">
                Caption
                <textarea
                  maxLength={500}
                  rows={3}
                  value={look.text}
                  onChange={(e) => adjust({ text: e.target.value }, "text")}
                />
              </label>
              <small>Tap the preview to place the caption.</small>
              <Range
                name="Caption size"
                value={look.size}
                min={1}
                max={30}
                unit="%"
                onChange={(size) => adjust({ size }, "size")}
              />
              <Color
                name="Text color"
                value={look.color}
                onChange={(color) => adjust({ color }, "color")}
              />
              <button
                className="button destructive"
                onClick={() => adjust({ text: "" })}
              >
                Delete caption
              </button>
            </>
          )}
          <OutputName value={filename} set={rename} example={movie?"edited-video":"photo-editor"}/>
          {section === "Export" &&
            (movie ? (
              <>
                <label className="field">
                  Video format
                  <select
                    value={container}
                    onChange={(e) => {
                      containerFor(e.target.value as Container);
                      invalidate();
                    }}
                  >
                    <option>WebM</option>
                    <option
                      value="MP4"
                      disabled={!canEncodeVideo(sound, "MP4")}
                    >
                      MP4
                    </option>
                  </select>
                </label>
                {!canEncodeVideo(sound, "MP4") && (
                  <small>
                    MP4 needs H.264 recording support and AAC when audio is
                    enabled.
                  </small>
                )}
                <label className="field">
                  Resolution
                  <select
                    value={resolution}
                    onChange={(e) => {
                      res(+e.target.value as VideoResolution);
                      invalidate();
                    }}
                  >
                    {[360, 480, 720, 1080].map((n) => (
                      <option key={n} value={n}>
                        Up to {n}p
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Quality
                  <select
                    value={profile}
                    onChange={(e) => {
                      tune(e.target.value as VideoQuality);
                      invalidate();
                    }}
                  >
                    <option value="compact">Compact</option>
                    <option value="balanced">Balanced</option>
                    <option value="detail">High detail</option>
                  </select>
                </label>
                <small>
                  {container} · {((end - start) / rate).toFixed(2)} seconds.
                  Export up to 120 seconds at a time. Keep this tab visible.
                  Audio is optional.
                </small>
              </>
            ) : (
              <>
                <label className="field">
                  Format
                  <select
                    value={format}
                    onChange={(e) => {
                      choose(e.target.value);
                      invalidate();
                    }}
                  >
                    {["PNG", "JPEG", "WebP", "BMP"].map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <Range
                  name="Output scale"
                  unit="%"
                  min={5}
                  value={factor}
                  onChange={(v) => {
                    resize(v);
                    invalidate();
                  }}
                />
                {format !== "PNG" && format !== "BMP" && (
                  <Range
                    name="Quality"
                    value={quality}
                    min={1}
                    onChange={(v) => {
                      setQuality(v);
                      invalidate();
                    }}
                  />
                )}
              </>
            ))}
          <small>
            {files[0].name} · {w} × {h} source
          </small>
          {editDraftId && (
            <small>
              Only the five adjustment sliders are restored. Export other edits
              before leaving.
            </small>
          )}
          {issue && (
            <p className="form-error" role="alert">
              {issue}
            </p>
          )}
          {result && (
            <>
              {result.type.startsWith("video") && resultUrl && (
                <>
                  <video controls src={resultUrl} aria-label="Exported video" />
                  <button
                    className="button button-primary"
                    onClick={() => save(namedFile(filename,result.name), result)}
                  >
                    Download {container}
                  </button>
                </>
              )}
              <FileActions toolId={id} files={[result]} results />
            </>
          )}
        </fieldset>
      </div>
      <div className="editor-footer">
        <button
          className="button button-outline"
          disabled={!past.length || busy}
          onClick={() => undo()}
        >
          <Undo2 size={17} />
          Undo
        </button>
        <button
          className="button button-outline"
          disabled={!future.length || busy}
          onClick={() => undo(true)}
        >
          <Redo2 size={17} />
          Redo
        </button>
        <span>
          {compare
            ? "Original"
            : movie
              ? container + " · " + (sound ? "audio" : "silent")
              : Math.round((bounds.width * factor) / 100) +
                " × " +
                Math.round((bounds.height * factor) / 100) +
                " px"}
        </span>
        {busy ? (
          <button
            className="button destructive"
            onClick={() => active.current?.abort()}
          >
            Cancel {Math.round(progress * 100)}%
          </button>
        ) : (
          <button
            className="button button-primary"
            disabled={!w}
            onClick={() => void output()}
          >
            <Download size={17} />
            {movie ? "Export " + container : "Download " + format}
          </button>
        )}
      </div>
    </div>
  );
}
