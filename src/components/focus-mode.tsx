"use client";

import { Maximize, Minimize } from "lucide-react";
import { useEffect, useState } from "react";

export function FocusMode() {
  const [focus, setFocus] = useState(false);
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
        setFocus(!focus);
        window.scrollTo({ top: 0, behavior: "instant" });
      }}
    >
      {focus ? <Minimize size={16} /> : <Maximize size={16} />}
      {focus ? "Exit focus" : "Focus"}
    </button>
  );
}
