import { encodeSpreadsheetData } from "./csv";
import type { ToolOutput } from "./types";
type Row = Record<string, string | number>;
export type Report = {
  title: string;
  text?: string;
  rows?: Row[];
  table?: (string | number)[][];
};
export const reportFormats = [
  "TXT",
  "CSV",
  "TSV",
  "JSON",
  "JSONL",
  "ODS",
  "ODT",
  "XLSX",
  "DOCX",
  "Markdown",
  "HTML",
  "XML",
  "PDF",
] as const;
export type ReportFormat = (typeof reportFormats)[number];

const xml = (v: string) =>
  v
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\r", "&#13;");
function letter(n: number): string {
  return (
    (n >= 26 ? letter(Math.floor(n / 26) - 1) : "") +
    String.fromCharCode(65 + (n % 26))
  );
}
// Inline strings keep leading zeros, dates and formula-like text literal.
export async function workbook(rows: (string | number)[][]) {
  const { zipSync, strToU8 } = await import("fflate");
  const ns = "http://schemas.openxmlformats.org/";
  const data = rows
    .map(
      (r, i) =>
        '<row r="' +
        (i + 1) +
        '">' +
        r
          .map((v, j) => {
            if (String(v).length > 32767 || j >= 16384 || i >= 1048576)
              throw Error(
                "These values exceed Excel limits. Choose JSON or TXT.",
              );
            const cell = '<c r="' + letter(j) + (i + 1) + '"';
            return typeof v === "number" && Number.isFinite(v)
              ? cell + "><v>" + v + "</v></c>"
              : cell +
                  ' t="inlineStr"><is><t xml:space="preserve">' +
                  xml(String(v)) +
                  "</t></is></c>";
          })
          .join("") +
        "</row>",
    )
    .join("");
  const sheet = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const rel = (type: string, target: string) =>
    strToU8(
      '<Relationships xmlns="' +
        ns +
        'package/2006/relationships"><Relationship Id="rId1" Type="' +
        ns +
        "officeDocument/2006/relationships/" +
        type +
        '" Target="' +
        target +
        '"/></Relationships>',
    );
  const bytes = zipSync(
    {
      "[Content_Types].xml": strToU8(
        '<Types xmlns="' +
          ns +
          'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' +
          sheet +
          'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' +
          sheet +
          'worksheet+xml"/></Types>',
      ),
      "_rels/.rels": rel("officeDocument", "xl/workbook.xml"),
      "xl/workbook.xml": strToU8(
        '<workbook xmlns="' +
          ns +
          'spreadsheetml/2006/main" xmlns:r="' +
          ns +
          'officeDocument/2006/relationships"><sheets><sheet name="Results" sheetId="1" r:id="rId1"/></sheets></workbook>',
      ),
      "xl/_rels/workbook.xml.rels": rel("worksheet", "worksheets/sheet1.xml"),
      "xl/worksheets/sheet1.xml": strToU8(
        '<worksheet xmlns="' +
          ns +
          'spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultColWidth="24" defaultRowHeight="16"/><sheetData>' +
          data +
          "</sheetData></worksheet>",
      ),
    },
    { level: 3 },
  );
  return new Blob([new Uint8Array(bytes)], { type: sheet + "sheet" });
}
export async function documentFile(title: string, text: string) {
  const { zipSync, strToU8 } = await import("fflate");
  const ns = "http://schemas.openxmlformats.org/";
  const mime =
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const paragraph = (line: string, heading = false) =>
    "<w:p><w:r><w:rPr>" +
    (heading
      ? '<w:b/><w:color w:val="2158A6"/><w:sz w:val="34"/>'
      : '<w:sz w:val="22"/>') +
    '</w:rPr><w:t xml:space="preserve">' +
    xml(line).replaceAll("\t", '</w:t><w:tab/><w:t xml:space="preserve">') +
    "</w:t></w:r></w:p>";
  if (text.length > 4_000_000)
    throw Error("Use TXT for a result over four million characters.");
  const lines = text.split(/\r\n|[\r\n]/);
  if (lines.length > 100000)
    throw Error("Use TXT for more than 100,000 lines.");
  const data = zipSync(
    {
      "[Content_Types].xml": strToU8(
        '<Types xmlns="' +
          ns +
          'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' +
          mime +
          '.main+xml"/></Types>',
      ),
      "_rels/.rels": strToU8(
        '<Relationships xmlns="' +
          ns +
          'package/2006/relationships"><Relationship Id="rId1" Type="' +
          ns +
          'officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
      ),
      "word/document.xml": strToU8(
        '<w:document xmlns:w="' +
          ns +
          'wordprocessingml/2006/main"><w:body>' +
          (title ? paragraph(title, true) : "") +
          lines.map((line) => paragraph(line)).join("") +
          "</w:body></w:document>",
      ),
    },
    { level: 3 },
  );
  return new Blob([new Uint8Array(data)], { type: mime });
}
// Store the MIME entry first and uncompressed, as required by OpenDocument.
async function openDocument(
  format: "ODS" | "ODT",
  title: string,
  grid: (string | number)[][],
  raw: string,
) {
  const { zipSync, strToU8 } = await import("fflate");
  const mime =
    "application/vnd.oasis.opendocument." +
    (format === "ODS" ? "spreadsheet" : "text");
  function content(value: string) {
    return xml(value.replace(/\r\n?/g, "\n")).replace(/ +|\n|\t/g, (spaces) =>
      spaces === "\n"
        ? "<text:line-break/>"
        : spaces === "\t"
          ? "<text:tab/>"
          : spaces.length === 1
            ? "<text:s/>"
            : '<text:s text:c="' + spaces.length + '"/>',
    );
  }
  function row(values: (string | number)[]) {
    const cells = values.map((v) => {
      const type =
        typeof v === "number" && Number.isFinite(v)
          ? 'office:value-type="float" office:value="' + v + '"'
          : 'office:value-type="string"';
      return (
        "<table:table-cell " +
        type +
        "><text:p>" +
        content(String(v)) +
        "</text:p></table:table-cell>"
      );
    });
    return "<table:table-row>" + cells.join("") + "</table:table-row>";
  }
  const body =
    format === "ODT"
      ? '<office:text><text:h text:outline-level="1">' +
        content(title) +
        "</text:h>" +
        raw
          .split(/\r\n?|\n/)
          .map((line) => "<text:p>" + content(line) + "</text:p>")
          .join("") +
        "</office:text>"
      : '<office:spreadsheet><table:table table:name="Results">' +
        grid.map(row).join("") +
        "</table:table></office:spreadsheet>";
  const header = '<?xml version="1.0" encoding="UTF-8"?>';
  const ns = "urn:oasis:names:tc:opendocument:xmlns:";
  const files = zipSync({
    mimetype: [strToU8(mime), { level: 0 }],
    "content.xml": strToU8(
      header +
        '<office:document-content xmlns:office="' +
        ns +
        'office:1.0" xmlns:text="' +
        ns +
        'text:1.0" xmlns:table="' +
        ns +
        'table:1.0" office:version="1.2"><office:body>' +
        body +
        "</office:body></office:document-content>",
    ),
    "META-INF/manifest.xml": strToU8(
      header +
        '<manifest:manifest xmlns:manifest="' +
        ns +
        'manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="' +
        mime +
        '"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>',
    ),
  });
  return new Blob([new Uint8Array(files)], { type: mime });
}
function textFile(text: string, mime: string) {
  return new Blob([text], { type: mime + ";charset=utf-8" });
}
export async function exportReport(report: Report, format: ReportFormat) {
  const { title, text, rows, table } = report;
  const grid: (string | number)[][] = [];
  if (table?.length) {
    for (const r of table) grid.push(r);
  } else if (rows?.length) {
    const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
    if (headers.length * rows.length > 500000)
      throw Error("Filter the table before exporting.");
    grid.push(headers);
    for (const r of rows)
      grid.push(headers.map((h) => (Object.hasOwn(r, h) ? r[h] : "")));
  } else if (text?.length) {
    grid.push(["Line", "Result"]);
    for (const line of text.split(/\r\n|[\r\n]/))
      grid.push([grid.length, line]);
  } else throw Error("Run the tool to get a result first.");
  const lines = grid.map((r) => r.map(String));
  const raw =
    table?.length || rows?.length
      ? lines.map((r) => r.join("\t")).join("\n")
      : text!;
  switch (format) {
    case "XML":
      return textFile('<?xml version="1.0" encoding="UTF-8"?><report><title>'+xml(title)+'</title>'+
        lines.map(line=>"<row>"+line.map(value=>"<cell>"+xml(value)+"</cell>").join("")+"</row>").join("")+"</report>","application/xml");
    case "HTML": {
      const heading=xml(title);
      const body=lines.map((line,i)=>{
        const tag=i===0?"th":"td";
        return "<tr>"+line.map(value=>"<"+tag+">"+xml(value)+"</"+tag+">").join("")+"</tr>";
      }).join("");
      return textFile(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${heading}</title>
        <style>body{font:16px system-ui;margin:4vw;color:#121e38}table{width:100%;border-collapse:collapse}td,th{white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid #ccd6ea;padding:.65em;text-align:left}th{background:#e6efff}tr:nth-child(odd){background:#f6f8fc}tr{break-inside:avoid}</style>
        <h1>${heading}</h1><table>${body}</table></html>`,"text/html");
    }
    case "DOCX":
      return documentFile(title, raw);
    case "TXT":
      return textFile(raw, "text/plain");
    case "JSON":
      return textFile(
        JSON.stringify(
          table?.length ? table : rows?.length ? rows : { title, result: text },
          null,
          2,
        ),
        "application/json",
      );
    case "CSV":
    case "TSV":
      return textFile(
        encodeSpreadsheetData(lines, format === "CSV" ? "," : "\t"),
        format === "CSV" ? "text/csv" : "text/tab-separated-values",
      );
    case "JSONL": {
      const records = table?.length
        ? table
        : rows?.length
          ? rows
          : text!.split(/\r\n?|\n/);
      return textFile(
        records.map((value) => JSON.stringify(value)).join("\n") + "\n",
        "application/x-ndjson",
      );
    }
    case "ODS":
    case "ODT":
      return openDocument(format, title, grid, raw);
    case "XLSX":
      return workbook(grid);
    case "Markdown":
      return textFile(
        "# " +
          title +
          "\n\n" +
          raw
            .split(/\r\n|[\r\n]/)
            .map((l) => "    " + l)
            .join("\n"),
        "text/markdown",
      );
    case "PDF": {
      const { reportPdf } = await import("./report-pdf");
      return reportPdf(title, raw);
    }
  }
}
export async function archiveResults(items: NonNullable<ToolOutput["files"]>) {
  const { zipSync } = await import("fflate");
  if (items.reduce((sum, f) => sum + f.blob.size, 0) > 120_000_000)
    throw Error("Download these files separately to conserve memory.");
  const entries: Record<string, Uint8Array> = {};
  for (const [i, item] of items.entries())
    entries[i + 1 + "-" + item.name.replace(/[^\w .-]/g, "_").slice(-150)] =
      new Uint8Array(await item.blob.arrayBuffer());
  return new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], {
    type: "application/zip",
  });
}
