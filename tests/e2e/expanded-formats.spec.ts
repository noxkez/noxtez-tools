import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { exportReport } from "../../src/engine/result-exports";
import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";
test.use({ serviceWorkers: "block" });
async function open(page: Page, id: string) {
  await page.goto("/tools/" + id);
  await page.locator("html[data-large]").waitFor();
  return page.getByLabel("Open local file", { exact: true });
}
async function save(page: Page, format: string) {
  await page.getByLabel("Result format", { exact: true }).selectOption(format);
  const result = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save export" }).click();
  const file = await result;
  expect(file.suggestedFilename()).toMatch(
    new RegExp("\\." + format + "$", "i"),
  );
  return readFile(await file.path());
}
test("on a phone a JSON Lines batch and an ODS batch run locally and their ODS and ODT exports reopen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await open(page, "word-count");
  const panel = page.locator(".batch-panel");
  await panel.locator("summary").click();
  const input = panel.getByLabel("Import batch file");
  await input.setInputFiles({
    name: "phrases.ndjson",
    mimeType: "application/x-ndjson",
    buffer: Buffer.from('{"$text":"alpha beta"}\n{"$text":"one two three"}\n'),
  });
  const run = panel.getByRole("button", { name: "Run batch" });
  await run.click();
  await expect(page.locator(".result-table tbody tr")).toHaveCount(2);
  await page.locator(".export-center input[type=text]").fill("Word results");
  for (const format of ["HTML","XML"]) {
    await page.getByLabel("Result format",{exact:true}).selectOption(format);
    const pending=page.waitForEvent("download");
    await page.getByRole("button",{name:"Save export"}).click();
    const report=await pending;
    expect(report.suggestedFilename()).toBe("Word results."+format.toLowerCase());
    const source=await readFile(await report.path(),"utf8");
    expect(source).toContain(format==="HTML"?"<table>":"<report>");
  }
  const records = (await save(page, "JSONL"))
    .toString()
    .trim()
    .split("\n")
    .map((row) => JSON.parse(row));
  expect(records).toHaveLength(2);
  const book = await exportReport(
    { title: "Example", table: [["$text"], ["one  two three"]] },
    "ODS",
  );
  await input.setInputFiles({
    name: "input.ods",
    mimeType: book.type,
    buffer: Buffer.from(await book.arrayBuffer()),
  });
  await expect(panel.getByLabel("Batch data")).toHaveValue(
    '"$text"\n"one  two three"',
  );
  await run.click();
  await expect(page.locator(".result-table tbody tr")).toHaveCount(1);
  const ods = await save(page, "ODS"),
    odt = await save(page, "ODT");
  await (
    await open(page, "xlsx-to-csv")
  ).setInputFiles({ name: "report.ods", mimeType: book.type, buffer: ods });
  await expect(
    page.getByRole("table", { name: "Worksheet data" }),
  ).toContainText(/Words/i);
  await (
    await open(page, "docx-text-extractor")
  ).setInputFiles({
    name: "report.odt",
    mimeType: "application/vnd.oasis.opendocument.text",
    buffer: odt,
  });
  await expect(page.getByLabel("Document body text")).toHaveValue(/Words/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});
test("an oversized repeated ODS cell is refused before expansion", async ({
  page,
}) => {
  const book = await exportReport(
    { title: "Check", table: [["hello"]] },
    "ODS",
  );
  const parts = unzipSync(new Uint8Array(await book.arrayBuffer()));
  parts["content.xml"] = strToU8(
    strFromU8(parts["content.xml"]).replace(
      "<table:table-cell ",
      '<table:table-cell table:number-columns-repeated="900000000" ',
    ),
  );
  const buffer = Buffer.from(
    zipSync({ ...parts, mimetype: [parts.mimetype, { level: 0 }] }),
  );
  await (
    await open(page, "xlsx-to-csv")
  ).setInputFiles({ name: "excess.ods", mimeType: book.type, buffer });
  await expect(
    page.locator(".visual-settings").getByRole("alert"),
  ).toContainText("expansion");
});
test("GIF to BMP to PNG round trip preserves the image and row padding", async ({
  page,
}) => {
  const input = await open(page, "image-convert");
  await input.setInputFiles({
    name: "pixel.gif",
    mimeType: "image/gif",
    buffer: Buffer.from(
      "R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==",
      "base64",
    ),
  });
  await page
    .getByRole("combobox", { name: "Output format" })
    .selectOption("BMP");
  const run = page.getByRole("button", { name: "Run tool", exact: true });
  await run.click();
  const result = page.waitForEvent("download");
  await page.getByRole("button", { name: /pixel-noxtez\.bmp/ }).click();
  const bmp = await readFile(await (await result).path());
  expect(bmp.subarray(0, 2).toString()).toBe("BM");
  expect(bmp.length).toBe(58);
  expect(bmp.readUInt32LE(18)).toBe(1);
  expect(bmp.readUInt32LE(22)).toBe(1);
  await (
    await open(page, "image-info")
  ).setInputFiles({ name: "pixel.bmp", mimeType: "image/bmp", buffer: bmp });
  await run.click();
  await expect(page.locator(".tool-output-text")).toContainText(
    '"format": "BMP"',
  );
  await (
    await open(page, "image-rotate")
  ).setInputFiles({ name: "pixel.bmp", mimeType: "image/bmp", buffer: bmp });
  await run.click();
  await expect(
    page.getByRole("button", { name: /pixel-noxtez\.png/ }),
  ).toBeVisible();
});
test("32 MB file can be processed, reopened from opt-in history and verified", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto("/settings");
  await page.getByRole("switch", { name: "Remember recent files" }).click();
  await page.getByRole("switch", { name: "Keep file copies" }).click();
  const input = await open(page, "checksum");
  const size = 32_000_000;
  const expected = createHash("sha256")
    .update(Buffer.alloc(size, 97))
    .digest("hex");
  const attach = async () =>
    input.evaluate((node, length) => {
      const data = new DataTransfer();
      data.items.add(
        new File([new Uint8Array(length).fill(97)], "large.txt", {
          type: "text/plain",
        }),
      );
      (node as HTMLInputElement).files = data.files;
      node.dispatchEvent(new Event("change", { bubbles: true }));
    }, size);
  await attach();
  const run = page.getByRole("button", { name: "Run tool", exact: true });
  await run.click();
  await expect(page.locator(".tool-output-text")).toContainText(expected, {
    timeout: 30000,
  });
  // Security tools must stay out of history even when copies are opted in.
  await page.goto("/recent");
  await expect(page.locator(".recent-file")).toHaveCount(0);
  await open(page, "zip-create");
  await attach();
  const download = page.getByRole("button", { name: "Download ZIP" });
  await expect(download).toBeVisible();
  await page.goto("/recent");
  const recent = page.locator(".recent-file").filter({ hasText: "large.txt" });
  await recent.getByRole("button", { name: "Reopen" }).click();
  await expect(download).toBeVisible();
  const result = page.waitForEvent("download");
  await download.click();
  const bytes = unzipSync(await readFile(await (await result).path()))[
    "large.txt"
  ];
  expect(bytes.length).toBe(size);
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(expected);
});
test("CSV Studio detects TSV and edits rows beyond the initial preview", async ({
  page,
}) => {
  const input = await open(page, "csv-studio");
  const rows = [
    "Name\tValue",
    ...Array.from({ length: 112 }, (_, i) => "Row " + (i + 1) + "\t" + i),
  ];
  await input.setInputFiles({
    name: "table.tsv",
    mimeType: "text/tab-separated-values",
    buffer: Buffer.from(rows.join("\n")),
  });
  await expect(page.getByLabel("Input separator")).toHaveValue("\t");
  await page.getByRole("button", { name: "Next page" }).click();
  await page.getByLabel("Name row 112").fill("London, UK");
  const data = (await save(page, "TSV")).toString();
  expect(data).toContain("London, UK\t111");
  expect(data).toContain("Row 1\t0");
});
