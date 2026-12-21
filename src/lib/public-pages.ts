import { categories, toolPath, type Tool, type CategoryId } from "./catalog";

export const tagline = "Local browser tools";
export const destinations = {
  "/": [
    "Free Online Tools for PDFs, Images, Code & Data",
    "Edit PDFs, resize photos, format JSON, clean spreadsheets and run calculators. Choose a tool or drop a file to find compatible tools in your browser.",
    "Free tools for everyday tasks",
  ],
  "/tools": [
    "All Online Tools by Category",
    "Browse PDF editors, image converters, developer tools, calculators and more. Search by task, file format or category.",
    "Explore all tools",
  ],
  "/workbench": [
    "File Workbench for Local Conversions",
    "Inspect a file, combine cleanup and conversion steps, then download the result. Work with PDFs, images, JSON and spreadsheets in your browser.",
    "File Workbench",
  ],
  "/community": [
    "Noxtez Community",
    "Ask for help with tools, share workflows and suggest improvements in the public Noxtez community rooms.",
    "Community",
  ],
  "/tez": [
    "Tez Tool Assistant",
    "Describe your task to Tez to find a Noxtez tool and get step-by-step help with supported formats and settings.",
    "Ask Tez",
  ],
  "/about": [
    "About Noxtez",
    "Explore how Noxtez handles files locally, suggests compatible tools and lets you save your favorite workflows.",
    "About Noxtez",
  ],
  "/contact": [
    "Contact & Sponsorship",
    "Contact the Noxtez team about feedback, partnerships or sponsoring a placement on the homepage.",
    "Get in touch",
  ],
  "/privacy": [
    "Privacy Policy",
    "See how local files, saved settings, public comments and Tez requests are handled, and how to remove your browser data.",
    "Privacy policy",
  ],
  "/terms": [
    "Terms of Use",
    "Read the terms for using Noxtez tools, sharing content and participating in community discussions.",
    "Terms of use",
  ],
  "/workflows/csv": [
    "CSV Tools for Cleaning, Analysis & Conversion",
    "Choose a CSV tool to remove duplicates, compare files, pivot columns, make a chart or convert a spreadsheet to JSON or PDF.",
    "CSV tools by task",
  ],
  "/workflows/csv-cleanup": [
    "Clean CSV and Convert to JSON",
    "Remove duplicate CSV rows and convert the cleaned records to a JSON array in a single browser workflow.",
    "Clean CSV to JSON",
  ],
} as const;

export const categoryGuides: Record<CategoryId, string> = {
  pdf: "Merge, split and compress PDFs, sign forms, annotate pages or extract text from scans with OCR.",
  image:
    "Crop, resize or compress photos, convert image formats and create collages in your browser.",
  design:
    "Pick a HEX color, build a palette and compare text and background contrast for a design.",
  media:
    "Trim a clip, resize a video, capture a frame or extract and edit audio in your browser.",
  developer:
    "Format and validate code, inspect JSON, encode text and convert data for development.",
  data: "Clean spreadsheets, compare CSV files, explore sales trends and export charts or tables.",
  text: "Count words, change case, remove repeated lines and prepare text for writing or publishing.",
  security:
    "Generate random passwords, calculate file checksums and process sensitive inputs locally.",
  business:
    "Calculate costs, compare financial scenarios, review invoices and prepare business documents.",
  general:
    "Create ZIP archives, organize tasks and find everyday utilities for work, home and play.",
  calendar: "Calculate dates, measure elapsed time and plan across time zones.",
  units:
    "Convert measurements such as length, area, volume, mass and temperature between units.",
  validation:
    "Check whether common numbers, identifiers and other values follow the expected format.",
  math: "Solve equations, calculate with matrices and explore geometry and engineering formulas.",
  statistics:
    "Summarize datasets, compare distributions and calculate statistical measures from sample values.",
  maps: "Measure distances and areas, work with coordinates and process GeoJSON map data.",
  barcodes:
    "Generate scannable labels in a range of barcode formats and export graphics for printing.",
};

export function catalogPaths(list: readonly Tool[], tez: boolean) {
  const ids = new Set(list.map((t) => t.id));
  const active = new Set(list.map((t) => t.category));
  return [
    ...Object.keys(destinations).filter((path) => {
      if (path === "/workbench" || path === "/community") return false;
      if (path === "/tez") return tez;
      if (path === "/workflows/csv-cleanup")
        return ids.has("csv-dedupe") && ids.has("csv-to-json");
      if (path === "/workflows/csv")
        return list.some(
          (t) =>
            t.category === "data" &&
            (t.id.startsWith("csv-") ||
              t.id === "chart-studio" ||
              t.id === "json-to-csv"),
        );
      return true;
    }),
    ...categories
      .filter((c) => active.has(c.id))
      .map((c) => "/categories/" + c.id),
    ...list.map((t) => toolPath(t.id)),
  ];
}
export function cardPath(path: string) {
  return "/share/v2" + (path === "/" ? "/home" : path) + ".jpg";
}
