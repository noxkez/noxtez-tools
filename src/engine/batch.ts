import { getTool } from "@/lib/catalog";
import { batchRows, type BatchInput } from "@/lib/batch-input";
import { encodeSpreadsheetData } from "./csv";
import { runTool } from "./run";
import type { ToolOutput } from "./types";

export interface BatchRequest extends BatchInput {
  id: string;
  values: Record<string, string>;
}
const maxOutput = 20_000_000;

export async function runBatch(
  request: BatchRequest,
  progress?: (done: number, total: number) => void,
): Promise<ToolOutput> {
  const tool = getTool(request.id);
  if (!tool) throw Error("Unknown tool.");
  const inputs = batchRows(tool, request);
  const rows: { Row: number; Status: string; Result: string }[] = [];
  const generated: Record<string, Uint8Array> = {};
  let bytes = 0;
  for (const [i, row] of inputs.entries()) {
    const { $text = "", ...fields } = row;
    try {
      const out = await runTool({
        id: tool.id,
        files: [],
        values: { ...request.values, ...fields },
        text: $text,
      });
      const info: string[] = [];
      for (const [fileIndex, file] of (out.files ?? []).entries()) {
        const name =
          i +
          1 +
          "-" +
          (fileIndex + 1) +
          "-" +
          file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        bytes += file.blob.size;
        if (bytes > maxOutput) break;
        generated[name] = new Uint8Array(await file.blob.arrayBuffer());
        info.push(name);
      }
      const text =
        out.text || (out.rows ? JSON.stringify(out.rows) : info.join(", "));
      bytes += new TextEncoder().encode(text).length;
      rows.push({ Row: i + 1, Status: "OK", Result: text });
    } catch (e) {
      rows.push({
        Row: i + 1,
        Status: "Error",
        Result: (e instanceof Error
          ? e.message
          : "Unable to process this row"
        ).slice(0, 400),
      });
    }
    if (bytes > maxOutput) throw Error("Output exceeds 20 MB. Use fewer rows.");
    if (i % 5 === 0 || i === inputs.length - 1)
      progress?.(i + 1, inputs.length);
  }
  const csv = encodeSpreadsheetData([
    ["Row", "Status", "Result"],
    ...rows.map((r) => [String(r.Row), r.Status, r.Result]),
  ]);
  const files: NonNullable<ToolOutput["files"]> = [
    {
      name: tool.id + "-results.csv",
      blob: new Blob([csv], { type: "text/csv;charset=utf-8" }),
    },
    {
      name: tool.id + "-results.json",
      blob: new Blob([JSON.stringify(rows)], { type: "application/json" }),
    },
  ];
  if (Object.keys(generated).length) {
    const { zipSync } = await import("fflate");
    files.unshift({
      name: tool.id + "-files.zip",
      blob: new Blob([Uint8Array.from(zipSync(generated, { level: 1 }))], {
        type: "application/zip",
      }),
    });
  }
  return { rows, files };
}
