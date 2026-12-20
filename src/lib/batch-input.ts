import type { Tool } from "./catalog";
import { csvDelimiters, parseDelimitedRows } from "@/engine/csv";

export const maxBatchRows = 200;
export const maxBatchInput = 1_000_000;
export type BatchFormat = keyof typeof csvDelimiters | "json";
export interface BatchInput {
  source: string;
  format: BatchFormat;
  header: boolean;
}
export function canBatch(tool: Tool) {
  return (
    !tool.studio &&
    tool.input !== "file" &&
    !!(tool.input === "text" || tool.fields?.length)
  );
}
export function batchFields(tool: Tool) {
  return [
    ...(tool.input === "text"
      ? [
          {
            key: "$text",
            label: "Source text",
            example: tool.sample ?? "Example",
          },
        ]
      : []),
    ...(tool.fields ?? []).map((f) => ({
      key: f.key,
      label: f.label,
      example: f.default,
    })),
  ];
}
export function batchRows(tool: Tool, { source, format, header }: BatchInput) {
  if (!canBatch(tool))
    throw Error("This tool needs a different type of input.");
  if (new TextEncoder().encode(source).length > maxBatchInput)
    throw Error("Import up to 1 MB of text.");
  const columns = batchFields(tool);
  const normalize = (s: string) => s.trim().toLowerCase();
  function column(name: string) {
    // Prefer the stable field key to a translated or repeated display label.
    const key = columns.find((c) => normalize(c.key) === normalize(name));
    if (key) return key.key;
    const matches = columns.filter(
      (c) => normalize(c.label) === normalize(name),
    );
    if (matches.length !== 1)
      throw Error(
        "Check column “" + name + "”. Use the field keys from the example.",
      );
    return matches[0].key;
  }
  function mapKeys(names: string[]) {
    const keys = names.map(column);
    if (new Set(keys).size !== keys.length)
      throw Error("Duplicate columns. Use one value for each field.");
    return keys;
  }
  const list: Record<string, string>[] = [];
  function append(names: string[], values: unknown[]) {
    if (!names.length || values.length !== names.length)
      throw Error("Check the column count in row " + (list.length + 1) + ".");
    if (list.length >= maxBatchRows)
      throw Error("Run up to " + maxBatchRows + " rows at once.");
    list.push(
      Object.fromEntries(
        names.map((key, i) => {
          const item = values[i];
          if (item == null)
            throw Error("A value is missing in row " + (list.length + 1) + ".");
          return [
            key,
            typeof item === "object" ? JSON.stringify(item) : String(item),
          ];
        }),
      ),
    );
  }
  if (format === "json") {
    let items: unknown;
    try {
      items = JSON.parse(source);
    } catch {
      throw Error("Check your JSON. Use an array of objects or arrays.");
    }
    if (!Array.isArray(items)) throw Error("Provide a JSON array.");
    for (const item of items) {
      if (Array.isArray(item))
        append(
          columns.slice(0, item.length).map((c) => c.key),
          item,
        );
      else if (item && typeof item === "object")
        append(mapKeys(Object.keys(item)), Object.values(item));
      else append([columns[0].key], [item]);
    }
  } else {
    const records = parseDelimitedRows(source, csvDelimiters[format]).filter(
      (r) => r.length !== 1 || r[0].trim(),
    );
    const names = header
      ? mapKeys(records.shift() ?? [])
      : columns.slice(0, records[0]?.length ?? 0).map((c) => c.key);
    for (const row of records) append(names, row);
  }
  if (!list.length) throw Error("Enter at least one data row.");
  if (tool.input === "text" && list.some((row) => !("$text" in row)))
    throw Error("Include the Source text column.");
  return list;
}
