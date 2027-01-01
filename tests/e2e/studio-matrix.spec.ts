import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";
import { zipSync, strToU8 } from "fflate";
import sharp from "sharp";
import { tools, type Tool } from "../../src/lib/catalog";
import { sourceFileTypes } from "../../src/lib/file-format-spec";
import { exportReport } from "../../src/engine/result-exports";

function sound() {
  const b = Buffer.alloc(44 + 32000);
  b.write("RIFF");
  b.writeUInt32LE(b.length - 8, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16000, 24);
  b.writeUInt32LE(32000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(32000, 40);
  for (let i = 0; i < 16000; i++)
    b.writeInt16LE(Math.round(6000 * Math.sin((i * Math.PI) / 80)), 44 + 2 * i);
  return b;
}
const examples: Record<string, string> = {
  "invoice-batch-review":
    "invoice_id,customer,invoice_date,due_date,currency,amount\nONE,Acme,2026-01-01,2026-01-30,USD,12",
  "sales-analysis":
    "Day,Product title,Net sales,Currency\n2026-04-01,Tea,120.00,USD\n2026-04-02,Coffee,80.00,USD\n2026-04-03,Tea,25.00,USD\n2026-04-04,Coffee,85.00,USD",
  "lead-follow-up":
    "Lead Name,Next Follow-up,Lead Status,Next Action\nAsha,2026-05-01,Qualified,Check quote",
  "javascript-format": "const add=(a,b)=>a+b;",
  "typescript-format": "const value:number=7;",
  "html-format": "<main><p>Sample</p></main>",
  "markdown-format": "# Example\n\nText",
  "css-format": "body{margin:2px}",
  "sql-format": "select id from orders",
  "graphql-format": "query Users{users{id}}",
  "yaml-format": "hello: world",
  "cron-explain": "0 9 * * 1",
  "json-types": '{"name":"Local"}',
};
async function fixture(tool: Tool) {
  const f = (name: string, mimeType: string, buffer: Buffer) => ({
    name,
    mimeType,
    buffer,
  });
  const text = examples[tool.id] ?? "Month,Sales\nMay,20\nJune,35";
  switch (tool.formats?.[0]) {
    case "PDF": {
      const doc = await PDFDocument.create();
      doc
        .addPage([480, 520])
        .drawText("Order sheet", { x: 30, y: 390, size: 20 });
      doc.addPage([390, 400]);
      return f("fixture.pdf", "application/pdf", Buffer.from(await doc.save()));
    }
    case "VIDEO":
      return f(
        "clip.webm",
        "video/webm",
        await readFile(
          tool.id === "video-extract-audio"
            ? "tests/fixtures/video-audio/tone.webm"
            : "tests/fixtures/video-inspection/color-bars.webm",
        ),
      );
    case "AUDIO":
      return f("tone.wav", "audio/wav", sound());
    case "PNG":
      return f(
        "scene.png",
        "image/png",
        await sharp({
          create: {
            width: 320,
            height: 180,
            channels: 3,
            background: "#385ddd",
          },
        })
          .png()
          .toBuffer(),
      );
    case "CSV":
      return f("sheet.csv", "text/csv", Buffer.from(text));
    case "ZIP":
      return f(
        "bundle.zip",
        "application/zip",
        Buffer.from(zipSync({ "readme.txt": strToU8("local") })),
      );
    case "DOCX":
    case "XLSX": {
      const fmt = tool.formats[0];
      const doc = await exportReport(
        {
          title: "Report",
          table: [
            ["Month", "Sales"],
            ["May", 20],
          ],
        },
        fmt,
      );
      return f(
        "office." + fmt.toLowerCase(),
        doc.type,
        Buffer.from(await doc.arrayBuffer()),
      );
    }
    case "HTML":
      return f("page.html", "text/html", Buffer.from(text));
    case "JSON":
      return f("sample.json", "application/json", Buffer.from(text));
    default:
      return f(
        "example." + (sourceFileTypes.get(tool.id)?.[0] ?? "txt"),
        "text/plain",
        Buffer.from(text),
      );
  }
}
const studios = tools.filter((t) => t.studio);
test.describe.configure({ mode: "default", timeout: 600000 });
for (let start = 0; start < studios.length; start += 16) {
  const group = studios.slice(start, start + 16);
  test(
    "studio input and layout checks " +
      (start + 1) +
      "–" +
      (start + group.length),
    async ({ page }) => {
      const failures: string[] = [];
      for (const tool of group) {
        const errors: string[] = [];
        const handler = (err: Error) => errors.push(err.message);
        page.on("pageerror", handler);
        try {
          const response = await page.goto("/tools/" + tool.id, {
            waitUntil: "domcontentloaded",
            timeout: 90000,
          });
          if (response?.status() !== 200)
            throw Error("HTTP " + response?.status());
          const editor = page.locator(".visual-studio");
          await page.locator("html[data-large]").waitFor({ timeout: 35000 });
          if (
            [
              "csv-reconciliation",
              "csv-schema",
              "csv-delimiters",
              "subtitle-studio",
            ].includes(tool.id)
          ) {
            const subtitle = tool.id === "subtitle-studio";
            const pickers = editor.locator("input[type=file]");
            await expect(pickers.first()).toBeEnabled();
            for (const input of await pickers.all()) {
              await input.setInputFiles(
                subtitle
                  ? {
                      name: "scene.srt",
                      mimeType: "application/x-subrip",
                      buffer: Buffer.from(
                        "1\n00:00:00,000 --> 00:00:01,000\nWelcome\n",
                      ),
                    }
                  : {
                      name: "records.csv",
                      mimeType: "text/csv",
                      buffer: Buffer.from("Item,Value\nAlpha,12\nBeta,19"),
                    },
              );
            }
          }
          if (tool.input === "file") {
            const file = await fixture(tool);
            const input = editor.getByLabel("Open local file", { exact: true });
            await input.setInputFiles(
              tool.multiple
                ? [file, { ...file, name: "more-" + file.name }]
                : file,
              { timeout: 15000 },
            );
            await editor
              .locator(".visual-loader.loaded, .form-error")
              .first()
              .waitFor({ timeout: 16000 });
            if (!(await editor.locator(".visual-loader.loaded").count()))
              throw Error(
                await editor.locator(".form-error").first().innerText(),
              );
          }
          await editor
            .locator(
              "button:not(.visual-loader *),textarea,canvas,select,input:not([type=file]):not(.visual-row *),.lab,.studio-stack,.studio-grid",
            )
            .first()
            .waitFor({ state: "attached", timeout: 15000 });
          if (tool.studio === "code") {
            await expect(
              editor.getByRole("textbox", { name: "Source", exact: true }),
            ).toHaveValue(examples[tool.id]);
            await editor
              .getByRole("button", { name: "Run tool", exact: true })
              .click();
            await expect(editor.locator(".answer")).not.toBeEmpty();
          }
          if (tool.studio === "advanced")
            await expect(editor.locator(".pdf-editor")).toHaveAttribute(
              "aria-busy",
              "false",
              { timeout: 25000 },
            );
          for (const width of [375, 1440]) {
            await page.setViewportSize({
              width,
              height: width === 375 ? 812 : 950,
            });
            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth - innerWidth,
            );
            if (overflow > 1)
              errors.push("overflow " + overflow + "px at " + width);
          }
          const messages = await editor
            .locator('[role="alert"]:visible')
            .allTextContents();
          errors.push(...messages.filter((m) => m.trim()));
        } catch (e) {
          errors.push(String(e).slice(0, 650));
        } finally {
          page.off("pageerror", handler);
        }
        if (errors.length) failures.push(tool.id + ": " + errors.join(" / "));
      }
      expect(failures).toEqual([]);
    },
  );
}
