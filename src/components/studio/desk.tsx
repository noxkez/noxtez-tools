"use client";
import { useState, useMemo, useEffect } from "react";
import { FileSpreadsheet, Files, Download, ArrowUp } from "lucide-react";
import { type EditorProps, save, errorText } from "./common";
import { OutputName, namedFile } from "../output-name";
import { detectFile } from "@/lib/files";
import { docxText, xlsxBook } from "@/engine/office";
import { odsBook, odtText } from "@/engine/open-document";
import {
  column,
  revise,
  revisions,
  replacePhrase,
  type Grid,
  type DeskSheet,
} from "@/engine/desk";
import {
  exportReport,
  documentFile,
  type ReportFormat,
} from "@/engine/result-exports";

function Delivery({
  id,
  table,
  text,
}: {
  id: string;
  table?: Grid;
  text?: string;
}) {
  const [name, setName] = useState(""),
    [format, setFormat] = useState<ReportFormat>(table ? "XLSX" : "DOCX"),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  async function download() {
    wait(true);
    warn("");
    try {
      const blob =
        format === "DOCX" && text
          ? await documentFile("", text)
          : await exportReport({ title: id, table, text }, format);
      save(namedFile(name, id + "." + format.toLowerCase()), blob);
    } catch (e) {
      warn(errorText(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="desk-delivery">
      <OutputName value={name} set={setName} example={id} />
      <label>
        Format
        <select
          value={format}
          onChange={(e) => setFormat(e.target.value as ReportFormat)}
        >
          {(table
            ? ["XLSX", "ODS", "CSV", "TSV", "JSON", "PDF"]
            : ["DOCX", "ODT", "TXT", "PDF", "HTML"]
          ).map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </label>
      <button
        className="button button-primary"
        disabled={busy || (!table?.length && !text)}
        onClick={download}
      >
        <Download size={17} />
        {busy ? "Preparing…" : "Download " + format}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function Preview({ rows }: { rows: Grid }) {
  const [columnStart, scroll] = useState(0);
  const width = rows[0]?.length ?? 0;
  const left = columnStart < width ? columnStart : 0;
  const [start, move] = useState(0),
    [query, find] = useState("");
  const filtered = useMemo(
    () =>
      query.trim()
        ? rows.filter((row) =>
            row.some((v) =>
              String(v).toLowerCase().includes(query.trim().toLowerCase()),
            ),
          )
        : rows,
    [query, rows],
  );
  const offset = start < filtered.length ? start : 0;
  return (
    <div className="desk-preview">
      <div className="desk-row">
        <input
          type="search"
          aria-label="Search preview"
          placeholder="Search preview only"
          value={query}
          onChange={(e) => {
            find(e.target.value);
            move(0);
          }}
        />
        <span>
          {filtered.length ? offset + 1 : 0}–
          {Math.min(filtered.length, offset + 25)} of {filtered.length} rows
        </span>
        {width > 24 && (
          <label>
            Columns
            <select value={left} onChange={(e) => scroll(+e.target.value)}>
              {Array.from({ length: Math.ceil(width / 24) }, (_, i) => (
                <option key={i} value={i * 24}>
                  {column(i * 24)} – {column(Math.min(i * 24 + 23, width - 1))}
                </option>
              ))}
            </select>
          </label>
        )}
        {filtered.length > 25 && (
          <>
            <button
              className="button button-outline"
              disabled={!offset}
              onClick={() => move(offset - 25)}
            >
              Previous
            </button>
            <button
              className="button button-outline"
              disabled={offset + 25 >= filtered.length}
              onClick={() => move(offset + 25)}
            >
              Next
            </button>
          </>
        )}
      </div>
      <div tabIndex={0} role="region" aria-label="Result preview">
        <table>
          <tbody>
            {filtered.slice(offset, offset + 25).map((r, i) => (
              <tr key={i}>
                {r.slice(left, left + 24).map((v, j) => (
                  <td key={j}>{String(v)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
type Book = Awaited<ReturnType<typeof xlsxBook>>;
function SummaryChart({ rows }: { rows: Grid }) {
  const groups = rows.slice(1).filter((row) => typeof row[3] === "number");
  if (!groups.length) return null;
  const top = groups
    .sort((a, b) => Math.abs(+b[3]) - Math.abs(+a[3]))
    .slice(0, 6);
  const max = Math.abs(+top[0][3]) || 1;
  return (
    <div className="desk-chart">
      <div>
        <small>Groups</small>
        <strong>{rows.length - 1}</strong>
        <span>{groups.length > 6 ? "Top 6 by magnitude" : "Group totals"}</span>
      </div>
      <div>
        {top.map((r, i) => (
          <div key={i} title={String(r[0])}>
            <span>{r[0] || r[0] === 0 ? String(r[0]) : "Blank"}</span>
            <i>
              <b
                style={{ width: (100 * Math.abs(+r[3])) / max + "%" }}
                data-negative={+r[3] < 0}
              />
            </i>
            <strong>{r[3]}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
function Sheets({
  id,
  books,
  files,
}: {
  id: string;
  books: Book[];
  files: File[];
}) {
  const [indices, choose] = useState<number[]>([]),
    [inputs, read] = useState<DeskSheet[]>([]),
    [error, warn] = useState("");
  const [rule, clean] = useState("all"),
    [key, group] = useState(0),
    [value, measure] = useState(1);
  useEffect(() => {
    let active = true;
    (async () => {
      const result: DeskSheet[] = [];
      let cells = 0;
      for (const [i, book] of books.entries()) {
        const sheet = book[indices[i] ?? 0];
        if (!sheet) throw Error("No worksheets found.");
        const grid = await sheet.read();
        if (!active) return;
        cells += grid.length * (grid[0]?.length ?? 0);
        if (cells > 500000)
          throw Error("Choose sheets with at most 500,000 cells together.");
        result.push({
          name: files[i].name,
          rows: grid.map((r) =>
            r.map((c) =>
              c.numeric &&
              c.text !== "" &&
              Number.isFinite(+c.text) &&
              String(+c.text) === c.text
                ? +c.text
                : c.text,
            ),
          ),
        });
      }
      if (active) read(result);
    })().catch((e) => {
      if (active) warn(errorText(e));
    });
    return () => {
      active = false;
    };
  }, [books, indices, files]);
  const header = inputs[0]?.rows[0] ?? [];
  const result = useMemo(() => {
    try {
      return {
        table: revise(id, inputs, rule, key, header.length < 2 ? 0 : value),
      };
    } catch (e) {
      return { error: errorText(e) };
    }
  }, [id, inputs, rule, key, value, header.length]);
  const cols = header.map((v, i) => (
    <option key={i} value={i}>
      {column(i)} · {String(v).slice(0, 55)}
    </option>
  ));
  return (
    <>
      <div className="desk-row">
        {books.map((book, i) =>
          book.length === 1 ? (
            <small key={i}>
              {books.length > 1 ? files[i].name + " · " : ""}Sheet ·{" "}
              {book[0].name}
            </small>
          ) : (
            <label key={i}>
              {files[i].name}
              <select
                aria-label={"Worksheet " + (i + 1)}
                value={indices[i] ?? 0}
                onChange={(e) => {
                  const next = indices.slice();
                  next[i] = +e.target.value;
                  warn("");
                  read([]);
                  choose(next);
                  group(0);
                  measure(1);
                }}
              >
                {book.map((s, j) => (
                  <option key={j} value={j}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          ),
        )}
        {id === "excel-summary" && (
          <>
            <label>
              Group by
              <select value={key} onChange={(e) => group(+e.target.value)}>
                {cols}
              </select>
            </label>
            <label>
              Measure
              <select
                value={header.length < 2 ? 0 : value}
                onChange={(e) => measure(+e.target.value)}
              >
                {cols}
              </select>
            </label>
          </>
        )}
        {id === "excel-cleaner" && (
          <label>
            Clean rows
            <select value={rule} onChange={(e) => clean(e.target.value)}>
              <option value="all">Trim, remove blanks and duplicates</option>
              <option value="trim">Trim and remove blank rows</option>
              <option value="duplicates">Remove exact duplicates</option>
            </select>
          </label>
        )}
      </div>
      {error || result.error ? (
        <p role="alert">{error || result.error}</p>
      ) : result.table?.length ? (
        <>
          <small>
            {id === "excel-compare"
              ? result.table.length - 1 + " differing cells"
              : id === "excel-cleaner"
                ? inputs[0].rows.length - result.table.length + " rows removed"
                : "Saved worksheet values"}{" "}
            · No formulas or number formatting. Dates may appear as numbers.
          </small>
          {id === "excel-summary" && <SummaryChart rows={result.table} />}
          <Preview rows={result.table} />
          <Delivery id={id} table={result.table} />
        </>
      ) : (
        <p role="status">
          {inputs.length
            ? "Add the revision to compare both files."
            : "Reading worksheets…"}
        </p>
      )}
    </>
  );
}
function Drafts({
  id,
  docs,
}: {
  id: string;
  docs: { name: string; text: string }[];
}) {
  const [parts, reorder] = useState(docs),
    [custom, edit] = useState<string>(),
    [find, seek] = useState(""),
    [to, replace] = useState(""),
    [error, warn] = useState("");
  const diff = useMemo(() => {
    if (id === "docx-compare" && docs[1])
      try {
        return { parts: revisions(docs[0].text, docs[1].text) };
      } catch (e) {
        return { error: errorText(e) };
      }
  }, [docs, id]);
  if (diff?.error) return <p role="alert">{diff.error}</p>;
  if (diff?.parts)
    return (
      <>
        <p>
          {diff.parts.some((c) => c.kind !== "Unchanged")
            ? "Paragraph changes"
            : "The body text is identical."}
        </p>
        <div className="desk-paper">
          {diff.parts.map((c, i) => (
            <div data-change={c.kind} key={i}>
              <b>{c.kind}</b>
              {"\n"}
              {c.text}
            </div>
          ))}
        </div>
        <Delivery
          id={id}
          text={diff.parts.map((c) => c.kind + "\n" + c.text).join("\n")}
        />
      </>
    );
  const original = parts.map((p) => p.text).join("\n\n");
  const text = custom ?? original;
  return (
    <>
      {id === "docx-merge" &&
        parts.map((p, i) => (
          <div className="desk-row" key={i}>
            <strong>
              {i + 1}. {p.name}
            </strong>
            {i > 0 && (
              <button
                disabled={custom !== undefined}
                className="button button-outline"
                onClick={() => {
                  const next = parts.slice();
                  [next[i - 1], next[i]] = [p, parts[i - 1]];
                  reorder(next);
                }}
              >
                <ArrowUp size={16} />
                Move earlier
              </button>
            )}
          </div>
        ))}
      <small>
        Body only · Images and rich formatting are omitted.{" "}
        {id === "docx-merge" ? "Arrange files before editing." : ""}
      </small>
      <div className="desk-row">
        <label>
          Find
          <input value={find} onChange={(e) => seek(e.target.value)} />
        </label>
        <label>
          Replace with
          <input value={to} onChange={(e) => replace(e.target.value)} />
        </label>
        <button
          className="button button-outline"
          disabled={!find || !text.includes(find)}
          onClick={() => {
            try {
              edit(replacePhrase(text, find, to));
              warn("");
            } catch (e) {
              warn(errorText(e));
            }
          }}
        >
          Replace all
        </button>
        <button
          className="button button-outline"
          disabled={custom === undefined}
          onClick={() => {
            edit(undefined);
            warn("");
          }}
        >
          Restore body
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <textarea
        aria-label="Document draft"
        className="desk-paper"
        value={text}
        onChange={(e) => edit(e.target.value)}
      />
      <small>
        {text.length.toLocaleString()} characters{" "}
        {find && " · " + (text.split(find).length - 1) + " matches"}
      </small>
      <Delivery id={id} text={text} />
    </>
  );
}
export default function Desk({ id, files }: EditorProps) {
  const sheet = id.startsWith("excel-");
  const [books, setBooks] = useState<Book[]>(),
    [docs, setDocs] = useState<{ name: string; text: string }[]>(),
    [error, warn] = useState("");
  useEffect(() => {
    let active = true;
    (async () => {
      const workbooks: Book[] = [],
        documents: { name: string; text: string }[] = [];
      for (const file of files) {
        const fmt = await detectFile(file),
          buffer = await file.arrayBuffer();
        if (!active) return;
        if (sheet)
          workbooks.push(await (fmt === "ODS" ? odsBook : xlsxBook)(buffer));
        else
          documents.push({
            name: file.name,
            text: await (fmt === "ODT" ? odtText : docxText)(buffer),
          });
      }
      if (active) {
        setBooks(workbooks);
        setDocs(documents);
      }
    })().catch((e) => {
      if (active) warn(errorText(e));
    });
    return () => {
      active = false;
    };
  }, [files, sheet]);
  if (!files.length) return null;
  const needsPair =
    id.endsWith("compare") || id.endsWith("merge") || id.endsWith("append");
  return (
    <div className="local-desk">
      <strong className="desk-banner">
        {sheet ? <FileSpreadsheet /> : <Files />}{" "}
        {sheet ? "Workbook" : "Document"} · local preview
      </strong>
      {error ? (
        <p role="alert">{error}</p>
      ) : needsPair && files.length < 2 ? (
        <p role="status">
          Add a second file to continue. The first file stays open.
        </p>
      ) : !books || !docs ? (
        <p role="status">Opening locally…</p>
      ) : sheet ? (
        <Sheets id={id} files={files} books={books} />
      ) : (
        <Drafts id={id} docs={docs} />
      )}
    </div>
  );
}
