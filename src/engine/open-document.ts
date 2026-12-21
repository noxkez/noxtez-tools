import { officeArchive, type SheetCell } from "./office";

const base = "urn:oasis:names:tc:opendocument:xmlns:";
const office = base + "office:1.0",
  table = base + "table:1.0",
  text = base + "text:1.0";
const invalid = () =>
  Error("This OpenDocument file is damaged, encrypted or unsupported.");
const tooLarge = () =>
  Error("This OpenDocument exceeds the local expansion or sheet limits.");
async function readBody(buffer: ArrayBuffer, kind: "spreadsheet" | "text") {
  const root = await officeArchive(buffer).xml("content.xml");
  if (root.namespaceURI !== office || root.localName !== "document-content")
    throw invalid();
  const body = root.getElementsByTagNameNS(office, "body")[0];
  const data = body?.firstElementChild;
  if (!data || data.namespaceURI !== office || data.localName !== kind)
    throw invalid();
  return data;
}
function count(element: Element, ns: string, key: string) {
  const n = Number(element.getAttributeNS(ns, key) ?? 1);
  if (!Number.isSafeInteger(n) || n < 1) throw invalid();
  return n;
}
function value(node: Element) {
  const parts: string[] = [];
  const walker = node.ownerDocument.createTreeWalker(
    node,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );
  let length = 0;
  for (let item = walker.nextNode(); item; item = walker.nextNode()) {
    const el = item as Element;
    let part = "";
    if (item.nodeType === Node.TEXT_NODE) part = item.nodeValue ?? "";
    else if (el.namespaceURI === text) {
      if (el.localName === "s") {
        const n = count(el, text, "c");
        if (n > 32767) throw tooLarge();
        part = " ".repeat(n);
      } else if (el.localName === "tab") part = "\t";
      else if (el.localName === "line-break") part = "\n";
    }
    if ((length += part.length) > 5_000_000) throw tooLarge();
    if (part) parts.push(part);
  }
  return parts.join("");
}
export async function odtText(buffer: ArrayBuffer) {
  const body = await readBody(buffer, "text");
  const lines: string[] = [];
  let size = 0;
  const walker = body.ownerDocument.createTreeWalker(
    body,
    NodeFilter.SHOW_ELEMENT,
  );
  for (let node = walker.nextNode() as Element | null; node;) {
    if (
      node.namespaceURI === text &&
      (node.localName === "h" || node.localName === "p")
    ) {
      const part = value(node);
      if ((size += part.length + 1) > 5_000_000) throw tooLarge();
      lines.push(part);
      // Skip descendants already included in this paragraph.
      while (!walker.nextSibling())
        if (!walker.parentNode() || walker.currentNode === body)
          return lines.join("\n");
      node = walker.currentNode as Element;
    } else node = walker.nextNode() as Element | null;
  }
  return lines.join("\n");
}

function readCell(cell: Element): SheetCell {
  const kind = cell.getAttributeNS(office, "value-type");
  if (kind === "float" || kind === "currency" || kind === "percentage") {
    const n = cell.getAttributeNS(office, "value");
    if (n && Number.isFinite(Number(n))) return { text: n, numeric: true };
  }
  if (kind === "date" || kind === "time" || kind === "boolean") {
    const data = cell.getAttributeNS(office, kind + "-value");
    if (data) return { text: data };
  }
  // Read stored values only. Neither formulas nor external links are evaluated.
  const lines = Array.from(cell.children).filter(
    (el) => el.namespaceURI === text && el.localName === "p",
  );
  if (!lines.length)
    return { text: cell.getAttributeNS(office, "string-value") ?? "" };
  let length = 0;
  const output = lines.map((line) => {
    const paragraph = value(line);
    if ((length += paragraph.length + 1) > 5_000_000) throw tooLarge();
    return paragraph;
  });
  return { text: output.join("\n") };
}

function sheetRows(sheet: Element) {
  const rows: SheetCell[][] = [];
  let height = 0,
    width = 0,
    characters = 0;
  for (const row of sheet.getElementsByTagNameNS(table, "table-row")) {
    const times = count(row, table, "number-rows-repeated");
    const cells: SheetCell[] = [];
    let x = 0;
    for (const cell of row.children) {
      if (
        cell.namespaceURI !== table ||
        !["table-cell", "covered-table-cell"].includes(cell.localName)
      )
        continue;
      const copies = count(cell, table, "number-columns-repeated");
      const field = readCell(cell);
      x += copies;
      // Office suites often repeat trailing empty rows to fill a whole sheet.
      if (!field.text) continue;
      width = Math.max(width, x);
      characters += field.text.length * copies * times;
      if (
        width > 300 ||
        height + times > 20_000 ||
        width * (height + times) > 200_000 ||
        characters > 5_000_000
      )
        throw tooLarge();
      while (cells.length < x - copies) cells.push({ text: "" });
      while (cells.length < x) cells.push(field);
    }
    height += times;
    if (cells.length) {
      while (rows.length < height - times) rows.push([]);
      while (rows.length < height) rows.push(cells);
    }
  }
  return rows.map((row) =>
    Array.from({ length: width }, (_, i) => row[i] ?? { text: "" }),
  );
}
export async function odsBook(buffer: ArrayBuffer) {
  const body = await readBody(buffer, "spreadsheet");
  const sheets = Array.from(body.children).filter(
    (el) => el.namespaceURI === table && el.localName === "table",
  );
  if (!sheets.length || sheets.length > 100) throw invalid();
  return sheets.map((sheet, i) => ({
    name: sheet.getAttributeNS(table, "name") || "Sheet " + (i + 1),
    read: async () => sheetRows(sheet),
  }));
}
