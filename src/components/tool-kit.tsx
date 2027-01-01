"use client";

import { useRef, useState } from "react";
import { ArrowUp, ArrowDown, Layers3, Trash2, X, Plus } from "lucide-react";
import { searchTools, toolPath } from "@/lib/catalog";
import { useCatalog } from "./catalog-context";
import { ActionGlyph } from "./action-glyph";
import { save } from "./studio/common";

const key = "noxtez:kit";
export function ToolKit({ id }: { id: string }) {
  const catalog = useCatalog();
  const dialog = useRef<HTMLDialogElement>(null);
  const [ids, set] = useState<string[]>([]);
  const [query, find] = useState("");
  const [notice, tell] = useState("");
  const [open, show] = useState(false);
  function launch() {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      set(
        Array.isArray(saved)
          ? Array.from(
              new Set<string>(
                saved.filter((id) => catalog.some((t) => t.id === id)),
              ),
            ).slice(0, 20)
          : [],
      );
      tell("");
    } catch {
      tell("Could not read saved tools on this device.");
    }
    find("");
    show(true);
    dialog.current?.showModal();
  }
  function persist(next: string[]) {
    set(next);
    try {
      if (next.length) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
      tell("");
    } catch {
      tell("Storage unavailable. This list will be lost when you leave.");
    }
  }
  function move(i: number, d: number) {
    const list = [...ids];
    [list[i], list[i + d]] = [list[i + d], list[i]];
    persist(list);
  }
  const selected = ids.flatMap((k) => catalog.find((t) => t.id === k) ?? []);
  const available = open ? catalog.filter((t) => !ids.includes(t.id)) : [];
  const current = catalog.find((t) => t.id === id);
  const results = query.trim()
    ? searchTools(query, available, 6)
    : available.filter((t) => current?.related.includes(t.id)).slice(0, 5);
  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label="Tool kit"
        title="Tool kit"
        onClick={launch}
      >
        <Layers3 size={18} />
      </button>
      <dialog
        ref={dialog}
        aria-label="Tool kit"
        className="kit-dialog"
        onClose={() => show(false)}
      >
        {open && (
          <>
            <div className="panel-header">
              <h2>Tool kit · {ids.length}/20</h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Close tool kit"
                onClick={() => dialog.current?.close()}
              >
                <X size={20} />
              </button>
            </div>
            <p>
              Arrange your workflow. Each tool opens in a new tab. Only the tool
              list is saved here, never the inputs or files.
            </p>
            {notice && <p role="status">{notice}</p>}
            <div className="pro-controls">
              {!ids.includes(id) && (
                <button
                  type="button"
                  className="button button-primary"
                  disabled={ids.length >= 20}
                  onClick={() => persist([...ids, id])}
                >
                  Add current tool
                </button>
              )}
              {!!ids.length && (
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() =>
                    save(
                      "tool-kit.txt",
                      selected
                        .map(
                          (t, i) =>
                            i +
                            1 +
                            ". " +
                            t.title +
                            "\n" +
                            new URL(toolPath(t.id), location.origin).href,
                        )
                        .join("\n\n"),
                    )
                  }
                >
                  Export links
                </button>
              )}
            </div>
            <ol>
              {selected.map((t, i) => (
                <li key={t.id}>
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    href={toolPath(t.id)}
                  >
                    {i + 1}. {t.title}
                  </a>
                  <button
                    type="button"
                    className="icon-button"
                    disabled={!i}
                    aria-label={"Move " + t.title + " up"}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp size={18} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    disabled={i === ids.length - 1}
                    aria-label={"Move " + t.title + " down"}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown size={18} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={"Remove " + t.title}
                    onClick={() => persist(ids.filter((k) => k !== t.id))}
                  >
                    <Trash2 size={18} />
                  </button>
                </li>
              ))}
            </ol>
            {ids.length < 20 && (
              <>
                <label className="field">
                  Find another tool
                  <input
                    type="search"
                    placeholder="Search by name or task"
                    maxLength={120}
                    value={query}
                    onChange={(e) => find(e.target.value)}
                  />
                </label>
                {results.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className="kit-add"
                    onClick={() => {
                      persist([...ids, t.id]);
                      find("");
                    }}
                  >
                    <ActionGlyph tool={t} />
                    {t.title}
                    <Plus size={17} />
                  </button>
                ))}
                {query.trim() && !results.length && (
                  <p>No more matches. Try another task.</p>
                )}
              </>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
