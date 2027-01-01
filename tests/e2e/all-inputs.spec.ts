import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { tools } from "../../src/lib/catalog";
import { batchFields } from "../../src/lib/batch-input";
import type { ToolOutput } from "../../src/engine/types";

for (const mobile of [false, true]) test.describe(mobile?"Touch phone":"Desktop",()=>{
test.use({viewport:mobile?{width:390,height:844}:{width:1440,height:960},hasTouch:mobile,isMobile:mobile});
test("exercise every worker tool with inputs or real PDF and raster files", async ({
  page,
}) => {
  test.setTimeout(240000);
  const cases = tools
    .filter((t) => !t.studio)
    .map((t) => {
      const values: Record<string, string> = Object.fromEntries(
        batchFields(t).map((f) => [f.key, f.example]),
      );
      const text = values.$text ?? t.sample ?? "";
      delete values.$text;
      if (t.id === "pdf-split") values.pages = "1,3";
      if (t.id === "pdf-reorder") values.pages = "3,1,2";
      if (t.id === "pdf-metadata") values.Title = "Quarterly report";
      if (t.id === "image-resize") values.pixels = "72";
      return { id: t.id, text, values, file: t.input === "file" };
    });
  expect(cases.length).toBe(901);
  const doc = await PDFDocument.create();
  for (const w of [300, 400, 500])
    doc.addPage([w, 600]).drawText("Sample " + w, { x: 35, y: 400 });
  const first = Array.from(await doc.save());
  const other = await PDFDocument.create();
  other.addPage([185, 215]);
  const second = Array.from(await other.save());
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor(url: string | URL, opts?: WorkerOptions) {
        super(url, opts);
        document.documentElement.dataset.job = String(url);
        document.documentElement.dataset.opts = JSON.stringify(opts ?? {});
      }
    };
  });
  await page.goto("/tools/tip");
  await page.getByRole("button", { name: "Run tool", exact: true }).click();
  await expect(page.locator(".tool-output-text")).toContainText(
    "36 per person",
  );
  const report = await page.evaluate(
    async ({ cases, first, second }) => {
      const canvas = document.createElement("canvas");
      canvas.width = 144;
      canvas.height = 90;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#267dff";
      ctx.fillRect(0, 0, 144, 90);
      ctx.fillStyle = "white";
      ctx.fillText("Local test", 20, 40);
      const sample = await new Promise<Blob>((ok) =>
        canvas.toBlob((b) => ok(b!)),
      );
      const photo = new File([sample], "photo.png", { type: sample.type });
      const pdf = new File([new Uint8Array(first)], "one.pdf", {
          type: "application/pdf",
        }),
        extra = new File([new Uint8Array(second)], "two.pdf", {
          type: pdf.type,
        });
      const worker = new Worker(
        document.documentElement.dataset.job!,
        JSON.parse(document.documentElement.dataset.opts!),
      );
      const errors: string[] = [],
        pdfs: { id: string; bytes: number[] }[] = [],
        completed: string[] = [];
      for (const job of cases) {
        const files = !job.file
          ? []
          : job.id === "pdf-merge"
            ? [pdf, extra]
            : job.id.startsWith("pdf-")
              ? [pdf]
              : [photo];
        try {
          const output = await new Promise<ToolOutput>((resolve, reject) => {
            const timeout = setTimeout(() => reject(Error("Timeout")), 15000);
            worker.onmessage = ({ data }) => {
              clearTimeout(timeout);
              if (data.error) reject(Error(data.error));
              else resolve(data.output);
            };
            worker.onerror = (e) => {
              clearTimeout(timeout);
              reject(Error(e.message));
            };
            worker.postMessage({ ...job, files });
          });
          if (
            !output?.text?.trim() &&
            !output.rows?.length &&
            !output.files?.length
          )
            throw Error("Missing output");
          if (job.id === "pdf-info" && JSON.parse(output.text!).pages !== 3)
            throw Error("Missing pages");
          for (const { name, blob } of output.files ?? []) {
            if (!blob.size) throw Error("Empty file " + name);
            if (blob.type.startsWith("image/")) {
              const img = new Image(),
                url = URL.createObjectURL(blob);
              try {
                img.src = url;
                await img.decode();
                if (!img.naturalWidth || !img.naturalHeight)
                  throw Error("No image pixels");
                if (job.id === "image-rotate" && img.naturalWidth !== 90)
                  throw Error("Rotation failed");
                if (job.id === "image-resize" && img.naturalWidth !== 72)
                  throw Error("Resize failed");
              } finally {
                URL.revokeObjectURL(url);
              }
            }
            if (name.endsWith(".pdf"))
              pdfs.push({
                id: job.id,
                bytes: Array.from(new Uint8Array(await blob.arrayBuffer())),
              });
          }
          completed.push(job.id);
        } catch (e) {
          errors.push(job.id + " " + String(e));
        }
      }
      worker.terminate();
      return { errors, pdfs, completed };
    },
    { cases, first, second },
  );
  expect(report.errors).toEqual([]);
  expect(new Set(report.completed).size).toEqual(cases.length);
  const pdfCounts: Record<string, number> = {
    "pdf-merge": 4,
    "pdf-delete": 2,
    "pdf-split": 2,
    "image-to-pdf": 1,
  };
  expect(report.pdfs).toHaveLength(9);
  for (const { id, bytes } of report.pdfs) {
    const output = await PDFDocument.load(new Uint8Array(bytes));
    expect(output.getPageCount(), id).toBe(pdfCounts[id] ?? 3);
    if (id === "pdf-merge") expect(output.getPage(3).getWidth()).toBe(185);
    if (id === "pdf-reorder") expect(output.getPage(0).getWidth()).toBe(500);
    if (id === "pdf-metadata")
      expect(output.getTitle()).toBe("Quarterly report");
    if (id === "pdf-rotate")
      expect(output.getPage(0).getRotation().angle).toBe(90);
  }
  await test
    .info()
    .attach("worker-inputs-passed", {
      body: JSON.stringify(report.completed),
      contentType: "application/json",
    });
    });
});
