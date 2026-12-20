import { test, expect, type Page } from "@playwright/test";
import { PDFDocument, degrees } from "pdf-lib";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function download(page: Page, name: string) {
  const saved = page.waitForEvent("download", { timeout: 20000 });
  await button(page, name).click();
  return readFile(await (await saved).path());
}
async function pdf() {
  const doc = await PDFDocument.create();
  doc.addPage([300, 480]).drawText("Agreement A", { x: 25, y: 345 });
  const sheet = doc.addPage([320, 510]);
  sheet.setRotation(degrees(90));
  sheet.drawText("Agreement B", { x: 30, y: 300 });
  return {
    name: "contract.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
}
test("mobile signature supports typed names, tap, move, resize, download and page export", async ({
  browser,
}) => {
  test.setTimeout(105000);
  const page = await browser.newPage({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
    baseURL: test.info().project.use.baseURL,
  });
  try {
    await page.goto("/tools/pdf-sign");
    await page.locator("html[data-large]").waitFor();
    await page.getByLabel("Open local file").setInputFiles(await pdf());
    const downloadPdf = button(page, "Download PDF");
    await expect(downloadPdf).toBeDisabled();
    await page.getByLabel("Page number").selectOption("1");
    await button(page, "Type").tap();
    await page.getByLabel("Signature name").fill("A. Sample");
    await expect(button(page, "Place signature")).toBeEnabled();
    await expect(downloadPdf).toBeDisabled();
    const canvas = page.getByLabel("PDF page preview");
    await canvas.tap({ position: { x: 100, y: 94 } });
    await expect(downloadPdf).toBeEnabled();
    await button(page, "Move or resize signature").tap();
    await button(page, "Larger").tap();
    await button(page, "Move right").tap();
    const output = await PDFDocument.load(await download(page, "Download PDF"));
    expect(output.getPageCount()).toBe(2);
    expect(output.getPage(1).getRotation().angle).toBe(90);
    expect(output.getPage(1).node.Resources()?.toString()).toContain("/Image");
    expect(output.getPage(0).node.Resources()?.toString()).not.toContain(
      "/Image",
    );
    await button(page, "Export pages").tap();
    const modal = page.getByRole("dialog", { name: "Export pages" });
    await expect(modal).toBeVisible();
    const png = await download(page, "Save pages");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1020, 640]);
    await modal.getByLabel("File format").selectOption("WebP");
    const webp = await download(page, "Save pages");
    expect(webp.toString("ascii", 8, 12)).toBe("WEBP");
    await modal.getByLabel("File format").selectOption("JPEG");
    await button(page, "All pages").click();
    const archive = unzipSync(await download(page, "Save pages"));
    expect(Object.keys(archive)).toEqual(["page-001.jpeg", "page-002.jpeg"]);
    expect([...archive["page-001.jpeg"].slice(0, 2)]).toEqual([255, 216]);
    await modal.getByLabel("File format").selectOption("TXT");
    const content = (await download(page, "Save pages")).toString();
    expect(content).toContain("Agreement A");
    expect(content).toContain("Agreement B");
    await modal.getByLabel("File format").selectOption("DOCX");
    const word = unzipSync(await download(page, "Save pages"));
    const xml = strFromU8(word["word/document.xml"]);
    expect(xml).toContain("Agreement A");
    expect(xml).toContain("Agreement B");
    await modal.getByLabel("File format").selectOption("PDF");
    await modal.getByLabel("First page").fill("2");
    const single = await PDFDocument.load(await download(page, "Save pages"));
    expect(single.getPageCount()).toBe(1);
    await button(page, "Close export").tap();
    await button(page, "Delete object").tap();
    await expect(downloadPdf).toBeDisabled();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);
  } finally {
    await page.close();
  }
});
test("transparent signature import and empty pad protection", async ({
  page,
}) => {
  await page.goto("/tools/pdf-sign");
  await page.locator("html[data-large]").waitFor();
  await page.getByLabel("Open local file").setInputFiles(await pdf());
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 540;
    c.height = 200;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 540, 200);
    ctx.fillStyle = "#142752";
    ctx.font = "italic 60px serif";
    ctx.fillText("Sample", 42, 126);
    return c.toDataURL().split(",")[1];
  });
  await button(page, "Upload").click();
  await page
    .getByLabel("Signature image")
    .setInputFiles({
      name: "ink.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
  await button(page, "Place signature").click();
  const file = await PDFDocument.load(await download(page, "Download PDF"));
  expect(file.getPage(0).node.Resources()?.toString()).toContain("/Image");
  await button(page, "Clear signature").click();
  await expect(button(page, "Place signature")).toBeDisabled();
  await button(page, "Undo").click();
  await expect(button(page, "Download PDF")).toBeDisabled();
});
test("export filtered results to actual spreadsheets, text and PDF", async ({
  page,
}) => {
  await page.goto("/tools/word-count");
  await page.getByLabel("Source text").fill("Local example here");
  await button(page, "Run tool").click();
  await page.getByLabel("Filter rows").fill("Words");
  const picker = page.getByLabel("Result format", { exact: true });
  await picker.selectOption("XLSX");
  const sheet = await download(page, "Save export");
  const book = unzipSync(sheet);
  expect(strFromU8(book["xl/worksheets/sheet1.xml"])).toMatch(/Words/i);
  for (const format of ["TXT", "CSV", "TSV", "JSON", "Markdown"]) {
    await picker.selectOption(format);
    const result = (await download(page, "Save export")).toString();
    expect(result).toMatch(/words/i);
    expect(result).toContain("3");
    expect(result).not.toMatch(/characters/i);
  }
  await picker.selectOption("PDF");
  expect(
    (
      await PDFDocument.load(await download(page, "Save export"))
    ).getPageCount(),
  ).toBe(1);
  await picker.selectOption("DOCX");
  const doc = await download(page, "Save export");
  await page.goto("/tools/docx-text-extractor");
  await page.locator("html[data-large]").waitFor();
  await page
    .getByLabel("Open local file", { exact: true })
    .setInputFiles({
      name: "results.docx",
      buffer: doc,
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
  await expect(page.getByLabel("Document body text")).toHaveValue(/Words\s+3/i);
  await page.goto("/tools/xlsx-to-csv");
  await page.locator("html[data-large]").waitFor();
  await page
    .getByLabel("Open local file", { exact: true })
    .setInputFiles({
      name: "results.xlsx",
      buffer: sheet,
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  await expect(
    page.getByRole("table", { name: "Worksheet data" }),
  ).toContainText(/Words\s*3/i);
});
