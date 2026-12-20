"use client";
import { useRef, useState } from "react";
import { FileUp, Layers, Play } from "lucide-react";
import type { Tool } from "@/lib/catalog";
import {
  batchFields,
  maxBatchInput,
  maxBatchRows,
  type BatchFormat,
  type BatchInput,
} from "@/lib/batch-input";
import { readUtf8File } from "@/lib/files";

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
  const input = useRef<HTMLInputElement>(null);
  function loadExample() {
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
    try {
      if (!file.size || file.size > maxBatchInput)
        throw Error("Choose a nonempty file up to 1 MB.");
      const text = await readUtf8File(file);
      if (text.includes("\0"))
        throw Error("Choose UTF-8 text, CSV, TSV or JSON.");
      setFormat(
        file.name.toLowerCase().endsWith(".tsv")
          ? "tab"
          : file.name.toLowerCase().endsWith(".json")
            ? "json"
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
            </select>
          </label>
          {format !== "json" && (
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
          accept=".csv,.tsv,.json,.txt,.psv"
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
            className="button button-primary"
            disabled={!source.trim() || !!error}
            onClick={() => run({ source, format, header })}
          >
            <Play size={15} />
            Run batch
          </button>
        </div>
        <small>
          Batch inputs stay in memory. Results include CSV and JSON downloads,
          plus a ZIP for generated files.
        </small>
      </fieldset>
    </details>
  );
}
