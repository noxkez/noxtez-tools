"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { save } from "./studio/common";
import { OutputName, namedFile } from "./output-name";
import { FilePenLine, Workflow, X } from "lucide-react";
import { useCatalog } from "./catalog-context";
import { toolPath, type Tool } from "@/lib/catalog";
import {
  inspectFile,
  stageFiles,
  supportsInspectedFile,
  MAX_BATCH_BYTES,
} from "@/lib/files";
import { ActionGlyph } from "./action-glyph";

// Only move original File objects after an explicit choice. Always revalidate in the destination.
export function FileActions({
  files,
  toolId,
  results = false,
}: {
  files: File[];
  toolId: string;
  results?: boolean;
}) {
  const catalog = useCatalog(),
    router = useRouter();
  const renameDialog = useRef<HTMLDialogElement>(null);
  const [renaming, setRenaming] = useState(false);
  const [source, pick] = useState(0),
    [copyName, rename] = useState("");
  const file = files[source];
  const modal = useRef<HTMLDialogElement>(null);
  const [visible, setVisible] = useState(false);
  const [choices, setChoices] = useState<Tool[]>();
  const [issue, setIssue] = useState("");
  const request = useRef(0);
  const [selection, select] = useState(-1);
  async function open(index = -1) {
    select(index);
    const selected = index < 0 ? files : [files[index]];
    const run = ++request.current;
    setVisible(true);
    setChoices(undefined);
    setIssue("");
    if (!modal.current?.open) modal.current?.showModal();
    try {
      const formats = await Promise.all(selected.map(inspectFile));
      if (run !== request.current) return;
      const bytes = selected.reduce((n, file) => n + file.size, 0);
      setChoices(
        catalog.filter((t) => {
          if (t.id === toolId) return false;
          if (!t.formats && t.id !== "checksum" && t.id !== "zip-create")
            return false;
          if (
            (t.id === "csv-append" || t.id === "pdf-merge") &&
            selected.length < 2
          )
            return false;
          if (
            selected.length > (t.maxFiles ?? 1) ||
            bytes > (t.maxInputBatchBytes ?? MAX_BATCH_BYTES)
          )
            return false;
          return selected.every(
            (file, i) =>
              file.size > 0 &&
              (t.formats
                ? supportsInspectedFile(t, file, formats[i])
                : file.size <= t.maxBytes),
          );
        }),
      );
    } catch {
      if (run !== request.current) return;
      setIssue("Could not inspect the files on this device.");
    }
  }
  return (
    <>
      <button
        type="button"
        className="button button-outline action-small"
        onClick={() => void open()}
      >
        <Workflow size={16} />
        {results ? "Use result in another tool" : "Open originals with…"}
      </button>
      {!results && (
        <>
          <button
            type="button"
            className="button button-outline action-small"
            onClick={() => {
              setRenaming(true);
              pick(0);
              rename("");
              renameDialog.current?.showModal();
            }}
          >
            <FilePenLine size={16} />
            Rename copy
          </button>
          <dialog
            ref={renameDialog}
            onClose={() => setRenaming(false)}
            className="handoff"
            aria-label="Rename copy"
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.target instanceof HTMLInputElement)
                e.preventDefault();
            }}
          >
            <div className="between">
              <h2>Rename a copy</h2>
              <button
                type="button"
                aria-label="Cancel rename"
                className="icon-button"
                onClick={() => renameDialog.current?.close()}
              >
                <X size={18} />
              </button>
            </div>
            <p>
              Download the original file with a new name. This copy excludes
              edits.
            </p>
            {renaming && files.length > 1 && (
              <label className="field">
                Source file
                <select
                  value={source}
                  onChange={(e) => {
                    pick(+e.target.value);
                    rename("");
                  }}
                >
                  {files.map((f, i) => (
                    <option key={i} value={i}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {renaming && file && (
              <>
                <OutputName value={copyName} set={rename} example={file.name} />
                <p>{namedFile(copyName, file.name)}</p>
                <button
                  type="button"
                  className="button button-primary"
                  disabled={
                    !copyName.trim() ||
                    namedFile(copyName, file.name) === file.name
                  }
                  onClick={() => {
                    save(namedFile(copyName, file.name), file);
                    renameDialog.current?.close();
                  }}
                >
                  Download copy
                </button>
              </>
            )}
          </dialog>
        </>
      )}
      <dialog
        className="handoff"
        aria-label="Compatible tools"
        ref={modal}
        onClose={() => {
          request.current++;
          setVisible(false);
        }}
      >
        <div className="between">
          <h2>Compatible tools</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close"
            onClick={() => modal.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <p>
          {results
            ? "Continue with the generated files."
            : "This opens the original files. Export any edits before leaving."}
        </p>
        {visible && files.length > 1 && (
          <label className="field">
            Continue with
            <select
              value={selection}
              onChange={(event) => void open(Number(event.currentTarget.value))}
            >
              <option value={-1}>All {files.length} files</option>
              {files.map((file, i) => (
                <option value={i} key={i}>
                  {file.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!visible ? null : issue ? (
          <p role="alert">{issue}</p>
        ) : !choices ? (
          <p role="status">Checking files…</p>
        ) : !choices.length ? (
          <p>No other tools accept this selection.</p>
        ) : (
          <div className="handoff-grid">
            {choices.map((tool) => (
              <button
                type="button"
                className="button button-outline"
                key={tool.id}
                onClick={() => {
                  stageFiles(
                    tool.id,
                    selection < 0 ? files : [files[selection]],
                  );
                  modal.current?.close();
                  router.push(toolPath(tool.id));
                }}
              >
                <ActionGlyph tool={tool} />
                {tool.title}
              </button>
            ))}
          </div>
        )}
      </dialog>
    </>
  );
}
