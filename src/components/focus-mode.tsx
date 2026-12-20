"use client";

import { Maximize, Minimize, Printer, Scan, Shrink } from "lucide-react";
import { useEffect, useState } from "react";

export function FocusMode() {
  const [focus, setFocus] = useState(false);
  const [full, setFull] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => {
      document.removeEventListener("fullscreenchange", update);
      if (document.fullscreenElement === document.documentElement)
        void document.exitFullscreen().catch(() => {});
    };
  }, []);
  useEffect(() => {
    if (!focus) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector("dialog[open]")
      )
        setFocus(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [focus]);
  return (
    <>
      <button
        type="button"
        className="button button-outline focus-mode"
        aria-pressed={focus}
        aria-label={focus ? "Exit focus" : "Focus"}
        title={
          focus
            ? "Return to the workspace (Esc)"
            : "Hide navigation and expand this tool"
        }
        onClick={() => {
          if (focus && document.fullscreenElement)
            void document.exitFullscreen().catch(() => {});
          setFocus(!focus);
          window.scrollTo({ top: 0, behavior: "instant" });
        }}
      >
        {focus ? <Minimize size={16} /> : <Maximize size={16} />}
        {focus ? "Exit focus" : "Focus"}
      </button>
      {focus && (
        <div className="focus-utilities">
          {document.fullscreenEnabled && !failed && (
            <button
              className="icon-button"
              aria-label={full ? "Exit fullscreen" : "Fullscreen"}
              title="Fullscreen"
              onClick={async () => {
                try {
                  if (full) await document.exitFullscreen();
                  else await document.documentElement.requestFullscreen();
                } catch {
                  setFailed(true);
                }
              }}
            >
              {full ? <Shrink size={18} /> : <Scan size={18} />}
            </button>
          )}
          <button
            className="icon-button"
            title="Print workspace"
            aria-label="Print workspace"
            onClick={() => window.print()}
          >
            <Printer size={18} />
          </button>
        </div>
      )}
    </>
  );
}
