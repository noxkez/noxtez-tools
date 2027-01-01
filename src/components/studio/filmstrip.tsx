import { useEffect, useRef } from "react";

const slots = 8;
export function Filmstrip({
  file,
  duration,
  position,
  start,
  end,
  jump,
}: {
  file: File;
  duration: number;
  position: number;
  start: number;
  end: number;
  jump: (seconds: number) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const targets = strip.current?.querySelectorAll("canvas");
    if (!targets || !duration || !Number.isFinite(duration)) return;
    const source = document.createElement("video");
    source.muted = true;
    source.playsInline = true;
    source.preload = "auto";
    let index = 0,
      closed = false;
    const url = URL.createObjectURL(file);
    function release() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      source.onseeked = source.onloadeddata = source.onerror = null;
      source.removeAttribute("src");
      source.load();
      URL.revokeObjectURL(url);
    }
    const timer = setTimeout(release, 20000);
    source.onerror = release;
    const sample = () => {
      if (!closed) source.currentTime = ((index + 0.5) * duration) / slots;
    };
    source.onloadeddata = sample;
    source.onseeked = () => {
      if (closed) return;
      const canvas = targets[index];
      const ratio = Math.max(
        canvas.width / source.videoWidth,
        canvas.height / source.videoHeight,
      );
      const w = source.videoWidth * ratio,
        h = source.videoHeight * ratio;
      try {
        canvas
          .getContext("2d")
          ?.drawImage(
            source,
            (canvas.width - w) / 2,
            (canvas.height - h) / 2,
            w,
            h,
          );
      } catch {
        release();
        return;
      }
      if (++index < slots) sample();
      else release();
    };
    source.src = url;
    return release;
  }, [file, duration]);
  return (
    <div
      className="frame-strip"
      ref={strip}
      role="group"
      aria-label="Source filmstrip"
    >
      {Array.from({ length: slots }, (_, i) => {
        const time = ((i + 0.5) * duration) / slots;
        return (
          <button
            type="button"
            key={i}
            aria-label={"Seek to " + time.toFixed(2) + " seconds"}
            onClick={() => jump(time)}
          >
            <canvas width={160} height={90} />
          </button>
        );
      })}
      <span
        className="cut-range"
        style={{
          left: Math.min(100, Math.max(0, (start / duration) * 100)) + "%",
          right: Math.min(100, Math.max(0, (1 - end / duration) * 100)) + "%",
        }}
      />
      <span
        className="cut-cursor"
        style={{ left: (position / duration) * 100 + "%" }}
      />
    </div>
  );
}
