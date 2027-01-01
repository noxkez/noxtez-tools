"use client";
import {ExportCenter} from "./export-center";
import { useMemo, useState } from "react";
import { FileJson, Pin, Trash2 } from "lucide-react";
import type { ToolOutput } from "@/engine/types";

export function ResultRows({
  tool,rows,
  save,
}: {
  tool: {id:string;title:string};
  rows: NonNullable<ToolOutput["rows"]>;
  save: (data: Blob) => void;
}) {
  const [filter, setFilter] = useState("");
  const [sort, order] = useState<{ by: string; descending: boolean }>();
  const columns = useMemo(
    () => Array.from(new Set(rows.flatMap((row) => Object.keys(row)))),
    [rows],
  );
  const visible = useMemo(() => {
    const term = filter.trim().toLowerCase();
    const result = term
      ? rows.filter((r) =>
          Object.values(r).some((v) => String(v).toLowerCase().includes(term)),
        )
      : rows;
    if (!sort) return result;
    const collation = new Intl.Collator(undefined, {
      numeric: true,
      sensitivity: "base",
    });
    return [...result].sort((a, b) => {
      const left = a[sort.by] ?? "",
        right = b[sort.by] ?? "";
      return (
        (sort.descending ? -1 : 1) *
        (typeof left === "number" && typeof right === "number"
          ? left - right
          : collation.compare(String(left), String(right)))
      );
    });
  }, [filter, rows, sort]);
  return (
    <>
      <div className="result-utilities">
        <input
          aria-label="Filter rows"
          type="search"
          placeholder="Filter rows"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <small>
          {visible.length} of {rows.length}
        </small>
        <button
          className="button button-outline"
          onClick={() =>
            save(
              new Blob([JSON.stringify(visible, null, 2)], {
                type: "application/json",
              }),
            )
          }
        >
          <FileJson size={16} />
          Export JSON
        </button>
      </div>
      <div className="result-table">
        <table>
          <thead>
            <tr>
              {columns.map((key) => (
                <th
                  key={key}
                  scope="col"
                  aria-sort={
                    sort?.by === key
                      ? sort.descending
                        ? "descending"
                        : "ascending"
                      : "none"
                  }
                >
                  <button
                    type="button"
                    title={"Sort by " + key}
                    onClick={() =>
                      order(
                        sort?.by !== key
                          ? { by: key, descending: false }
                          : sort.descending
                            ? undefined
                            : { by: key, descending: true },
                      )
                    }
                  >
                    {key}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, i) => (
              <tr key={i}>
                {columns.map((key) => (
                  <td key={key}>{Object.hasOwn(row, key) ? row[key] : ""}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!!visible.length&&<ExportCenter id={tool.id} title={tool.title} rows={visible}/> }
    </>
  );
}

// Kept in this component only. Never store output in drafts or send it to a server.
export function CompareResult({ value }: { value?: string }) {
  const [pinned, pin] = useState<string>();
  const match=(s?:string)=>s?.match(/^(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?) ([^\n]{1,36})$/i);
  const old=match(pinned),next=match(value);
  const amount=Number(next?.[1]),base=Number(old?.[1]);
  const scale=Math.max(1,Math.abs(amount),Math.abs(base));
  return (
    <>
      {value !== undefined && (
        <button
          className="button button-outline"
          onClick={() => pin(value)}
          disabled={pinned === value}
        >
          <Pin size={16} />
          {pinned === undefined ? "Pin for comparison" : "Update pinned result"}
        </button>
      )}
      {pinned !== undefined && (
        <section className="comparison">
          <div className="result-utilities">
            <strong>Pinned result</strong>
            <button
              className="button destructive"
              onClick={() => pin(undefined)}
            >
              <Trash2 size={16} />
              Remove pin
            </button>
          </div>
          <small>
            {value === undefined
              ? "Run the tool again to compare."
              : pinned === value
                ? "No changes."
                : "Result changed. " +
                  pinned.length +
                  " characters before, " +
                  value.length +
                  " now."}
          </small>
          {old&&next&&old[2]===next[2]&&Number.isFinite(amount-base)&&<div className="scenario-bars">
            <strong>Change · {amount>base?"+":""}{+(amount-base).toPrecision(10)} {next[2]}</strong>
            <label>Current · {value}<progress value={Math.abs(amount)} max={scale}/></label>
            <label>Pinned · {pinned}<progress value={Math.abs(base)} max={scale}/></label>
          </div>}
          <pre tabIndex={0}>{pinned}</pre>
        </section>
      )}
    </>
  );
}
