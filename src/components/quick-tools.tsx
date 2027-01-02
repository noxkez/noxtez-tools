"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  LayoutGrid,
  Check,
  ChevronDown,
  History,
  Star,
  Zap,
} from "lucide-react";
import { useMemo, useRef } from "react";
import { getCategory, highlights, toolPath } from "@/lib/catalog";
import { toggleFavorite, usePersonal } from "@/lib/personal";
import { useCatalog } from "./catalog-context";
import { ActionGlyph } from "./action-glyph";

const picks: Record<string, string[]> = {
  Popular: [
    "photo-editor",
    "video-editor",
    "invoice-maker",
    "pdf-editor",
    "recall-practice",
    "pdf-merge",
    "hex-color-picker",
    "qr-code",
  ],
  Essentials: [
    "image-compress",
    "json-format",
    "word-count",
    "pdf-split",
    "password",
    "zip-create",
    "csv-studio",
    "pdf-compress",
  ],
  Design: [
    "hex-color-picker",
    "image-colors",
    "gradient-builder",
    "palette-studio",
    "shadow-designer",
    "radius-designer",
    "color-contrast",
    "color-convert",
    "image-crop",
    "photo-editor",
    "image-flip",
    "image-resize",
  ],
  Daily: [
    "desk-calculator",
    "quick-notes",
    "task-list",
    "focus-timer",
    "world-clock",
    "stopwatch",
    "random-picker",
    "date-differenceinyears",
    "unit-convert",
    "tip",
    "discount",
    "event-builder",
  ],
  Documents: [
    "pdf-editor",
    "pdf-studio",
    "pdf-compress",
    "pdf-merge",
    "pdf-split",
    "pdf-sign",
    "pdf-to-text",
    "pdf-to-images",
    "pdf-ocr",
    "image-to-pdf",
    "pdf-text-editor",
    "pdf-annotate",
  ],
  Photos: [
    "photo-editor",
    "screenshot-studio",
    "image-crop",
    "image-compress",
    "image-resize",
    "image-flip",
    "image-watermark",
    "strip-metadata",
    "round-image",
    "image-border",
    "image-blur",
    "meme-maker",
  ],
  Work: [
    "invoice-maker",
    "receipt-maker",
    "quote-maker",
    "csv-studio",
    "chart-studio",
    "csv-pdf",
    "zip-create",
    "zip-extract",
    "compare-text",
    "loan-emi",
    "gst",
    "percentage",
  ],
  Play: [
    "random-picker",
    "sudoku",
    "tic-tac-toe",
    "minesweeper",
    "chess-clock",
    "bingo",
    "cube-timer",
    "scoreboard",
    "bracket",
    "teams",
    "dice",
    "secret-santa",
  ],
  Life: [
    "journal",
    "digital-detox",
    "life-weeks",
    "gift-finder",
    "greeting-card",
    "wedding-invite",
    "emergency-card",
    "panchang",
    "rahu-kaal",
    "baby-names",
    "zodiac",
    "vastu",
  ],
  Media: [
    "audio-trim",
    "audio-speed",
    "audio-normalize",
    "audio-fade",
    "audio-reverse",
    "audio-mono",
    "video-frame",
  ],
  Code: [
    "json-format",
    "javascript-format",
    "typescript-format",
    "html-format",
    "css-format",
    "sql-format",
    "graphql-format",
    "cron-explain",
    "json-types",
    "yaml-format",
    "markdown-format",
    "uuid",
  ],
};
export const quickGroups = Object.keys(picks);

const hint: Record<string, string> = {
  "hex-color-picker": "Sample and copy colors",
  "pdf-merge": "Combine documents",
  "photo-editor": "Adjust and enhance",
  "image-compress": "Reduce file size",
  "qr-code": "Turn text into a QR code",
  "word-count": "Count words and letters",
  "json-format": "Format and validate",
  password: "Create a strong password",
  "pdf-split": "Extract selected pages",
  "zip-create": "Bundle files together",
  "pdf-compress": "Make PDFs smaller",
  "csv-studio": "Clean and edit tables",
  "pdf-editor": "Edit text and add notes",
};
export function QuickTools({ featured }: { featured: string[] }) {
  const tools = useCatalog();
  const byId = useMemo(() => new Map(tools.map((t) => [t.id, t])), [tools]);
  const { favorite, recent } = usePersonal();
  const [tab, setTab] = useState("Popular");
  const [view, setView] = useState("Popular");
  const [open, setOpen] = useState(false);
  const group = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    try {
      const chosen = localStorage.getItem("noxtez:quick");
      if (chosen && quickGroups.includes(chosen)) setTab(chosen);
    } catch {}
  }, []);
  useEffect(() => {
    if (!open) return;
    function dismiss(e: Event) {
      if (!group.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);
  const groups = quickGroups.filter((k) => picks[k].some((id) => byId.has(id)));
  const selected = groups.includes(tab) ? tab : groups[0];
  const ids =
    view === "Saved"
      ? favorite
      : view === "Recent"
        ? recent
        : selected === "Popular"
          ? [
              ...featured.filter((id) => !highlights.includes(id)),
              ...picks.Popular,
            ]
          : (picks[selected] ?? []);
  const shown = [...new Set(ids)]
    .flatMap((id) => byId.get(id) ?? [])
    .slice(0, view === "Popular" && selected === "Popular" ? 8 : 12);
  return (
    <section className="quick-tools" aria-label="Quick actions">
      <div className="fasthead between">
        <h2>Quick actions</h2>
        <Link
          href="/tools"
          className="button button-outline action-small pearl-all"
        >
          <LayoutGrid size={15} />
          All tools
        </Link>
        <div className="switcher">
          {selected && (
            <div
              className="quick-picker"
              ref={group}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setOpen(false);
                  trigger.current?.focus();
                }
              }}
            >
              <button
                type="button"
                className="tog"
                aria-expanded={open}
                aria-pressed={view === "Popular"}
                aria-label={"Quick actions: " + selected}
                ref={trigger}
                onClick={() => {
                  if (view !== "Popular") setView("Popular");
                  else setOpen(!open);
                }}
              >
                <Zap />
                <span>{selected}</span>
                <ChevronDown />
              </button>
              {open && (
                <div className="quick-options">
                  {groups.map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={selected === k}
                      onClick={() => {
                        setTab(k);
                        setOpen(false);
                        trigger.current?.focus();
                        try {
                          localStorage.setItem("noxtez:quick", k);
                        } catch {}
                      }}
                    >
                      {k}
                      {k === selected && <Check />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {["Saved", "Recent"].map((name) => (
            <button
              type="button"
              key={name}
              className="tog"
              aria-label={name + " actions"}
              aria-pressed={view === name}
              onClick={() => {
                setOpen(false);
                setView(view === name ? "Popular" : name);
              }}
            >
              {name === "Saved" ? <Star /> : <History />}
              <span>{name}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="fastgrid" key={view + selected}>
        {shown.map((tool) => {
          const pinned = favorite.includes(tool.id);
          return (
            <div className="fastcard" key={tool.id}>
              <Link
                className="toolbtn"
                prefetch={false}
                href={toolPath(tool.id)}
                aria-describedby={"quick-hint-" + tool.id}
              >
                <ActionGlyph tool={tool} />
                <span>
                  <b>
                    {tool.id === "recall-practice"
                      ? "Study cards"
                      : tool.id === "qr-code"
                        ? "QR code"
                        : tool.title}
                  </b>
                  <small id={"quick-hint-" + tool.id} aria-hidden="true">
                    {hint[tool.id] ?? getCategory(tool.category)?.name}
                  </small>
                </span>
              </Link>
              <button
                className="quickstar"
                type="button"
                aria-label={(pinned ? "Unsave " : "Save ") + tool.title}
                aria-pressed={pinned}
                onClick={() => toggleFavorite(tool.id)}
              >
                <Star />
              </button>
            </div>
          );
        })}
      </div>
      {!shown.length && (
        <div className="empty-box">
          <p>
            {view === "Saved"
              ? "Star a tool to keep it here."
              : "No tools here yet."}
          </p>
          <Link href="/tools" className="button button-outline">
            Browse all tools
          </Link>
        </div>
      )}
    </section>
  );
}
