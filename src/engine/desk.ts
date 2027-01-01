import { diffLines } from "diff";
export type Grid = (string | number)[][];
export type DeskSheet = { name: string; rows: Grid };
export function column(i: number): string {
  return (
    (i >= 26 ? column(Math.floor(i / 26) - 1) : "") +
    String.fromCharCode(65 + (i % 26))
  );
}
export function revise(
  id: string,
  files: DeskSheet[],
  rule: string,
  key: number,
  value: number,
): Grid {
  if (!files.length) return [];
  const [a, b] = files,
    [header, ...body] = a.rows;
  if (!header) throw Error("Choose a worksheet with saved values.");
  if (id === "excel-transpose") {
    if (a.rows.length > 16384)
      throw Error(
        "Excel supports up to 16,384 columns. Choose a shorter sheet.",
      );
    return header.map((_, i) => a.rows.map((r) => r[i] ?? ""));
  }
  if (id === "excel-compare") {
    if (!b) return [];
    const result: Grid = [["Cell", "Change", "Original", "Revision"]];
    for (let i = 0; i < Math.max(a.rows.length, b.rows.length); i++) {
      const left = a.rows[i] ?? [],
        right = b.rows[i] ?? [];
      for (let j = 0; j < Math.max(left.length, right.length); j++) {
        const old = left[j] ?? "",
          next = right[j] ?? "";
        if (old !== next)
          result.push([
            column(j) + (i + 1),
            old === "" ? "Added" : next === "" ? "Removed" : "Changed",
            old,
            next,
          ]);
      }
    }
    return result;
  }
  if (id === "excel-append") {
    const result: Grid = [["Source file", ...header]];
    for (const f of files) {
      if (JSON.stringify(f.rows[0]) !== JSON.stringify(header))
        throw Error(
          "The first row in " +
            f.name +
            " must match the original headers and column order.",
        );
      for (const row of f.rows.slice(1)) result.push([f.name, ...row]);
    }
    return result;
  }
  if (id === "excel-summary") {
    const groups = new Map<
      string | number,
      { total: number; rows: number; n: number }
    >();
    for (const row of body) {
      const k = row[key] ?? "",
        cell = row[value];
      const g = groups.get(k) ?? { total: 0, rows: 0, n: 0 };
      g.rows++;
      if (
        typeof cell === "number" ||
        /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cell?.trim() ?? "")
      ) {
        g.total += Number(cell);
        g.n++;
        if (!Number.isFinite(g.total))
          throw Error("Values exceed the supported number range.");
      }
      groups.set(k, g);
    }
    return [
      [
        header[key] || column(key),
        "Rows",
        "Numeric values",
        "Sum · " + (header[value] || column(value)),
        "Average",
      ],
      ...Array.from(groups, ([k, g]) => [
        k,
        g.rows,
        g.n,
        g.n ? Number(g.total.toPrecision(15)) : "",
        g.n ? Number((g.total / g.n).toPrecision(15)) : "",
      ]),
    ];
  }
  const seen = new Set<string>(),
    result: Grid = [header];
  for (const source of body) {
    const row =
      rule === "duplicates"
        ? source
        : source.map((v) => (typeof v === "string" ? v.trim() : v));
    if (rule !== "duplicates" && row.every((v) => v === "")) continue;
    const hash = JSON.stringify(row);
    if (rule !== "trim" && seen.has(hash)) continue;
    seen.add(hash);
    result.push(row);
  }
  return result;
}
export function revisions(a: string, b: string) {
  if (a.length + b.length > 500000)
    throw Error("Compare smaller drafts, up to 500,000 characters together.");
  const parts = diffLines(a, b, { timeout: 450, maxEditLength: 2500 });
  if (!parts)
    throw Error("These drafts differ too much. Compare shorter sections.");
  return parts.map((part) => ({
    kind: part.added ? "Added" : part.removed ? "Removed" : "Unchanged",
    text: part.value,
  }));
}
export function replacePhrase(text: string, find: string, replacement: string) {
  if (!find) return text;
  const matches = text.split(find);
  if (
    text.length + (matches.length - 1) * (replacement.length - find.length) >
    4000000
  )
    throw Error("The edited body would be too large.");
  return matches.join(replacement);
}
