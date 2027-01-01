import type { Definition } from "../catalog";

function office(
  id: string,
  title: string,
  description: string,
  guide: string,
  keywords: string,
  maxFiles = 1,
): Definition {
  const sheet = id.startsWith("excel-");
  return {
    id,
    title,
    description,
    guide:
      guide +
      (sheet
        ? " Uses saved cell values without running formulas. Excel dates can appear as serial numbers."
        : " Rebuilds body paragraphs only. Styles, images, tables and headers are not preserved."),
    category: sheet ? "data" : "pdf",
    icon: sheet ? "table" : "write",
    keywords:
      (sheet
        ? "excel xlsx ods spreadsheet workbook "
        : "word docx odt document ") + keywords,
    input: "file",
    studio: "desk",
    formats: sheet ? ["XLSX", "ODS"] : ["DOCX", "ODT"],
    output: sheet ? "XLSX" : "DOCX",
    maxInputBytes: 8000000,
    ...(maxFiles > 1
      ? { multiple: true, maxFiles, maxInputBatchBytes: 24000000 }
      : {}),
  };
}
export const workspaceTools: Definition[] = [
  office(
    "excel-cleaner",
    "Excel Cleaner",
    "Trim cells and remove empty or duplicate rows in a worksheet.",
    "Open a sheet with headers in row one. Choose a cleanup rule and check the result before exporting.",
    "duplicates dedupe clean whitespace blanks",
  ),
  office(
    "excel-summary",
    "Excel Group Summary",
    "Summarize orders, expenses or sales by category with counts and totals.",
    "Choose a grouping column and a numeric measure in a sheet with headers. Blank and nonnumeric values are excluded from totals.",
    "pivot sum mean average report count by category",
  ),
  office(
    "excel-compare",
    "Compare Excel Files",
    "Find changed, added and removed cells across two worksheets.",
    "Open the original followed by its revision. Compare matching cell addresses in the selected sheets.",
    "diff changes audit reconcile",
    2,
  ),
  office(
    "excel-append",
    "Combine Excel Sheets",
    "Stack records from several workbooks and track their source files.",
    "Choose one sheet per file. Headers must match in the same order. The output adds a source column.",
    "append stack merge join files",
    6,
  ),
  office(
    "excel-transpose",
    "Transpose Excel Sheet",
    "Swap spreadsheet rows and columns and preview the new orientation.",
    "Choose a sheet to rotate its data axes. The first row becomes the first column.",
    "flip rows columns",
  ),
  office(
    "docx-editor",
    "Word Body Editor",
    "Edit paragraphs and replace phrases throughout a Word document.",
    "Choose a document. Revise the body, replace literal matches and save a new copy.",
    "find replace update edit paragraphs",
  ),
  office(
    "docx-compare",
    "Compare Word Documents",
    "Review added and deleted paragraphs between two drafts.",
    "Open the original first, then the revision. The report marks added and removed lines.",
    "diff revisions changes contracts",
    2,
  ),
  office(
    "docx-merge",
    "Combine Word Documents",
    "Arrange multiple documents into one editable draft.",
    "Select documents in order and move a document earlier before downloading the combined draft.",
    "merge append join chapters",
    6,
  ),
  {
    id: "creator-studio",
    studio: "creator",
    title: "Creator Studio",
    category: "media",
    icon: "camera",
    description:
      "Design a social cover, write your caption and script, and download a publishing kit.",
    keywords:
      "thumbnail reels instagram youtube tiktok content creator video social cover caption script brand campaign",
    guide:
      "Pick a canvas, add a local photo or use a gradient, and check the preview. Export a PNG or save a ZIP with your script, caption and project details.",
    output: "ZIP",
  },
];
