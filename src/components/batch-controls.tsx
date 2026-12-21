"use client";
import { useRef, useState } from "react";
import { Download, FileUp, Layers, Play } from "lucide-react";
import type { Tool } from "@/lib/catalog";
import {
  batchFields,
  maxBatchInput,
  maxBatchRows,
  type BatchFormat,
  type BatchInput,
} from "@/lib/batch-input";
import { readUtf8File } from "@/lib/files";
import type { xlsxBook } from "@/engine/office";
import { save } from "./studio/common";

type Sheets = Awaited<ReturnType<typeof xlsxBook>>;

export function BatchControls({
  tool,
  disabled,
  run,
  reset,
}: {
  tool: Tool;
  disabled: boolean;
  run: (batch: BatchInput) => void;
  reset: () => void;
}) {
  const columns = batchFields(tool);
  const [source, setSource] = useState("");
  const [header, setHeader] = useState(true);
  const [format, setFormat] = useState<BatchFormat>("comma");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [sheets, setSheets] = useState<Sheets>([]);
  const [sheet, selectSheet] = useState(0);
  const [templateError, setTemplateError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function template() {
    setTemplateError("");
    try {
      const { workbook } = await import("@/engine/result-exports");
      const blob = await workbook([
        columns.map((c) => c.key),
        columns.map((c) => c.example),
      ]);
      save(tool.id + "-template.xlsx", blob);
    } catch (e) {
      setTemplateError(
        e instanceof Error ? e.message : "Could not create a template.",
      );
    }
  }
  async function loadSheet(book: Sheets, index: number) {
    setReading(true);
    setError("");
    reset();
    selectSheet(index);
    setSource("");
    try {
      const rows = await book[index].read();
      if (!rows.length)
        throw Error("This worksheet has no values. Choose another worksheet.");
      if (rows.length > maxBatchRows + 1)
        throw Error("Use up to " + maxBatchRows + " rows plus a header.");
      // CSV in the local input field preserves leading zeros, quotes and line breaks.
      // Values come from the workbook's cached results. No formulas are executed.
      const text = rows
        .map((row) =>
          row.map((c) => '"' + c.text.replaceAll('"', '""') + '"').join(","),
        )
        .join("\n");
      if (new TextEncoder().encode(text).length > maxBatchInput)
        throw Error("Choose a smaller sheet. Parsed data must fit in 1 MB.");
      setFormat("comma");
      setHeader(true);
      setSource(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read this sheet.");
    } finally {
      setReading(false);
    }
  }
  function loadExample() {
    setSheets([]);
    setFormat("json");
    setError("");
    reset();
    const row = Object.fromEntries(
      columns.map((field) => [field.key, field.example]),
    );
    setSource(JSON.stringify([row, row], null, 2));
  }
  async function load(file: File) {
    setReading(true);
    setSource("");
    setError("");
    reset();
    setSheets([]);
    try {
      if (!file.size || file.size > maxBatchInput)
        throw Error("Choose a nonempty file up to 1 MB.");
      if (/\.(xlsx|ods)$/i.test(file.name)) {
        const { xlsxBook } = await import("@/engine/office");
        const book = await (
          /\.ods$/i.test(file.name)
            ? (await import("@/engine/open-document")).odsBook
            : xlsxBook
        )(await file.arrayBuffer());
        setSheets(book);
        await loadSheet(book, 0);
        return;
      }
      const text = await readUtf8File(file);
      if (text.includes("\0"))
        throw Error("Choose UTF-8 text, CSV, TSV, JSON or JSON Lines.");
      setFormat(
        file.name.toLowerCase().endsWith(".tsv")
          ? "tab"
          : /\.(ndjson|jsonl)$/i.test(file.name)
            ? "jsonl"
            : file.name.toLowerCase().endsWith(".json")
              ? "json"
              : file.name.toLowerCase().endsWith(".psv")
                ? "pipe"
                : "comma",
      );
      setSource(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
    } finally {
      setReading(false);
    }
  }
  return (
    <details className="batch-panel">
      <summary>
        <Layers size={16} />
        Batch processing
      </summary>
      <fieldset disabled={disabled || reading}>
        <p>
          Run up to {maxBatchRows} rows locally. Use columns in the order below
          or match headers by name. Missing columns use the form settings.
        </p>
        <div className="batch-keys">
          {columns.map((c) => (
            <span key={c.key}>
              {c.label} <code>{c.key}</code>
            </span>
          ))}
        </div>
        <div className="batch-actions">
          {sheets.length > 0 && (
            <label>
              Worksheet
              <select
                value={sheet}
                onChange={(e) => void loadSheet(sheets, Number(e.target.value))}
              >
                {sheets.map((s, i) => (
                  <option key={i} value={i}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Format{" "}
            <select
              value={format}
              onChange={(e) => {
                setFormat(e.target.value as BatchFormat);
                reset();
              }}
            >
              <option value="comma">CSV</option>
              <option value="tab">TSV</option>
              <option value="semicolon">Semicolon</option>
              <option value="pipe">Pipe</option>
              <option value="json">JSON array</option>
              <option value="jsonl">JSON Lines</option>
            </select>
          </label>
          {format !== "json" && format !== "jsonl" && (
            <label>
              <input
                type="checkbox"
                checked={header}
                onChange={(e) => {
                  setHeader(e.target.checked);
                  reset();
                }}
              />{" "}
              First row is a header
            </label>
          )}
        </div>
        {sheets.length > 0 && (
          <small>
            Preview uses saved worksheet values as CSV. Switching sheets
            replaces these rows.
          </small>
        )}
        <textarea
          aria-label="Batch data"
          rows={5}
          maxLength={maxBatchInput}
          placeholder="Paste rows or load a local file"
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setError("");
            reset();
          }}
        />
        <input
          hidden
          type="file"
          ref={input}
          aria-label="Import batch file"
          accept=".csv,.tsv,.json,.jsonl,.ndjson,.txt,.psv,.xlsx,.ods"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void load(file);
            e.target.value = "";
          }}
        />
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="batch-actions">
          <button
            type="button"
            className="button button-outline action-small"
            onClick={() => input.current?.click()}
          >
            <FileUp size={16} />
            Import rows
          </button>
          <button
            type="button"
            className="button button-outline action-small"
            onClick={loadExample}
          >
            Batch example
          </button>
          <button
            type="button"
            className="button button-outline action-small"
            onClick={() => void template()}
          >
            <Download size={16} />
            Excel template
          </button>
          <button
            type="button"
            className="button button-primary"
            disabled={!source.trim() || !!error}
            onClick={() => run({ source, format, header })}
          >
            <Play size={15} />
            Run batch
          </button>
        </div>
        {templateError && (
          <p role="alert" className="form-error">
            {templateError}
          </p>
        )}
        <small>
          Import XLSX, ODS, CSV, TSV, pipe-separated text, JSON or JSON Lines up
          to 1 MB. Rows stay in memory. Export results as a spreadsheet or
          download generated files as a ZIP.
        </small>
      </fieldset>
    </details>
  );
}
