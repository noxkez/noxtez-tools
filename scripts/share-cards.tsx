import sharp from "sharp";
import React from "react";
import { ImageResponse } from "next/og";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import {
  FilePenLine,
  Images,
  Palette,
  AudioLines,
  CodeXml,
  Sheet,
  Type,
  ShieldCheck,
  ChartColumnIncreasing,
  Blocks,
  CalendarDays,
  Ruler,
  BadgeCheck,
  Calculator,
  ChartPie,
  MapPin,
  Barcode,
  type LucideIcon,
  Files,
  Braces,
  Sparkles,
  ScanLine,
} from "lucide-react";
import {
  categories,
  tools,
  toolPath,
  type CategoryId,
} from "../src/lib/catalog";
import { cardPath, destinations, tagline } from "../src/lib/public-pages";
import { brand, siteUrl } from "../src/lib/brand";

const icons: Record<CategoryId, LucideIcon> = {
  pdf: FilePenLine,
  image: Images,
  design: Palette,
  media: AudioLines,
  developer: CodeXml,
  data: Sheet,
  text: Type,
  security: ShieldCheck,
  business: ChartColumnIncreasing,
  general: Blocks,
  calendar: CalendarDays,
  units: Ruler,
  validation: BadgeCheck,
  math: Calculator,
  statistics: ChartPie,
  maps: MapPin,
  barcodes: Barcode,
};
const colors: Record<string, string> = {
  pdf: "#ee3e56",
  image: "#7951ef",
  design: "#d33299",
  data: "#009c76",
  media: "#00899e",
  text: "#eb731d",
  business: "#0a9766",
  math: "#7151e7",
  barcodes: "#183555",
};
const svg = (content: string) =>
  "data:image/svg+xml;base64," + Buffer.from(content).toString("base64");
const mark = svg(readFileSync("public/noxtez-mark-light.svg", "utf8"));
const tile = (
  icon: LucideIcon,
  fill: string,
  x: number,
  y: number,
  size: number,
  angle: number,
) => {
  const drawing = renderToStaticMarkup(
    React.createElement(icon, {
      stroke: "white",
      strokeWidth: 1.85,
      absoluteStrokeWidth: false,
    }),
  )
    .replace(/^<svg[^>]*>/, "")
    .replace("</svg>", "");
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size / 100}) translate(-50 -50)">
 <rect y="6" width="100" height="100" rx="25" fill="#172454" opacity=".13"/>
 <rect y="3" width="100" height="100" rx="25" fill="${fill}"/>
 <rect y="3" width="100" height="100" rx="25" fill="#060d42" opacity=".25"/>
 <rect width="100" height="100" rx="25" fill="${fill}"/>
 <rect width="100" height="100" rx="25" fill="url(#shine)"/>
 <g transform="translate(20 20) scale(2.5)" fill="none" stroke="#fff" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${drawing}</g></g>`;
};
function graphic(category: CategoryId, main: LucideIcon) {
  const accent = colors[category] ?? "#235bfc";
  return svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 630" width="500" height="630">
 <defs><linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
 <circle cx="295" cy="315" r="227" fill="${accent}" opacity=".055"/>
 <circle cx="295" cy="315" r="288" fill="none" stroke="${accent}" stroke-width="2" opacity=".15"/>
 <circle cx="455" cy="170" r="13" fill="#ffbe24"/><circle cx="65" cy="418" r="10" fill="#2ad0af"/>
 ${tile(category === "pdf" ? Images : Files, category === "pdf" ? "#7042ff" : "#f4455e", 140, 121, 106, -15)}
 ${tile(main, accent, 280, 300, 250, 10)}
 ${tile(category === "developer" ? ScanLine : Braces, "#10ae96", 155, 518, 120, -10)}
 <path d="M409 446 Q413 486 453 490 Q413 494 409 534 Q405 494 365 490 Q405 486 409 446" fill="#8058f5"/></svg>`);
}
function width(s: string) {
  return [...s].reduce(
    (n, c) =>
      n +
      (/[ilI.,: ']/.test(c)
        ? 0.32
        : /[MWmw@]/.test(c)
          ? 0.94
          : /[A-Z]/.test(c)
            ? 0.72
            : 0.6),
    0,
  );
}
function wrap(title: string) {
  for (let size = 88; size >= 38; size -= 2) {
    const lines: string[] = [];
    for (const word of title.split(/ +/)) {
      const last = lines.length - 1;
      if (last < 0 || width(lines[last] + " " + word) * size > 655)
        lines.push(word);
      else lines[last] += " " + word;
    }
    if (
      lines.length <= 3 &&
      lines.every((line) => width(line) * size <= 655) &&
      lines.length * size <= 228
    )
      return { lines, size };
  }
  throw Error("Title too long for sharing: " + title);
}
const pages = [
  ...Object.entries(destinations).map(([path, [, , title]]) => ({
    path,
    title,
    label:
      path === "/" || path === "/workbench"
        ? "Files stay on your device"
        : path === "/tools"
          ? "PDFs, images, code and more"
          : path.startsWith("/workflows/")
          ? "Spreadsheet workflows"
          : "Noxtez.com",
    category: "general" as CategoryId,
  })),
  ...categories.map((c) => ({
    path: "/categories/" + c.id,
    title: c.name,
    label: "Tool collection",
    category: c.id,
  })),
  ...tools.map((t) => ({
    path: toolPath(t.id),
    title: t.title,
    label: categories.find((c) => c.id === t.category)!.name,
    category: t.category,
  })),
];
async function generate() {
  let count = 0;
  const toolbox = "data:image/png;base64," + (await sharp("public/toolbox.webp")
    .extract({ left: 440, top: 0, width: 780, height: 813 })
    .resize(470, 550, { fit: "cover", position: "centre" })
    .png().toBuffer()).toString("base64");
  // Render the artwork and lockup once per category. Only the lettering changes per tool.
  const templates = new Map<string, Buffer>();
  for (const { path, title, label, category } of pages) {
    if (
      !process.argv.includes("--dev") &&
      process.argv.length > 2 &&
      !process.argv.slice(2).includes(path)
    )
      continue;
    const output = join("public", cardPath(path));
    if (process.argv.includes("--dev") && existsSync(output)) continue;
    const { lines, size } = wrap(title);
    const landing = path === "/" || path === "/tools";
    const art = landing ? toolbox : graphic(
      category,
      path === "/tez"
        ? Sparkles
        : path === "/tools/pdf-merge"
          ? Files
          : icons[category],
    );
    const ink = "#10152a";
    const templateKey =
      landing ? "landing" : path === "/tools/pdf-merge" || path === "/tez" ? path : category;
    let template = templates.get(templateKey);
    if (!template) {
      const response = new ImageResponse(
        <div
          style={{
            display: "flex",
            width: "100%",
            height: "100%",
            backgroundColor: "#f6f8ff",
            color: ink,
          }}
        >
          <img
            width={landing ? 470 : 500}
            height={landing ? 550 : 630}
            src={art}
            style={{ position: "absolute", right: landing ? 28 : 0, top: landing ? 40 : 0, borderRadius: landing ? 34 : 0 }}
          />
          <div
            style={{
              display: "flex",
              alignItems: "center",
              position: "absolute",
              top: 62,
              left: 65,
              fontSize: 48,
              letterSpacing: "-2px",
              WebkitTextStroke: "1.8px " + ink,
            }}
          >
            <img
              width={68}
              height={68}
              src={mark}
              style={{ marginRight: 10 }}
            />
            {brand} Tools
          </div>
          <div
            style={{
              display: "flex",
              position: "absolute",
              top: 78,
              left: 434,
              borderLeft: landing ? "0" : "2px solid #b1bfdc",
              paddingLeft: 20,
              fontSize: 25,
              color: "#334570",
              WebkitTextStroke: "0.55px #334570",
            }}
          >
            {landing ? "" : tagline}
          </div>
          <div
            style={{
              display: "flex",
              position: "absolute",
              bottom: 62,
              left: 74,
              fontSize: 29,
              color: "#495772",
            }}
          >
            {siteUrl.hostname}
          </div>
        </div>,
        { width: 1200, height: 630 },
      );
      template = Buffer.from(await response.arrayBuffer());
      templates.set(templateKey, template);
    }
    const letters = new ImageResponse(
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: 690,
          height: 308,
          justifyContent: "center",
          paddingLeft: 8,
          color: ink,
        }}
      >
        <div
          style={{
            display: "flex",
            color: "#3157cf",
            fontSize: 30,
            marginBottom: 14,
            WebkitTextStroke: "0.6px #3157cf",
          }}
        >
          {label}
        </div>
        {lines.map((line, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              fontSize: size,
              lineHeight: 1.13,
              letterSpacing: "-2px",
              WebkitTextStroke: size * 0.04 + "px " + ink,
            }}
          >
            {line}
          </div>
        ))}
      </div>,
      { width: 690, height: 308 },
    );
    mkdirSync(dirname(output), { recursive: true });
    const input = Buffer.from(await letters.arrayBuffer());
    await sharp(template)
      .composite([{ input, left: 64, top: 162 }])
      .jpeg({ quality: 91, chromaSubsampling: "4:4:4" })
      .toFile(output);
    count++;
  }
  console.log("Rendered " + count + " Noxtez social previews.");
}
generate().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
