import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";

test("keyboard search, focus, batches and downloadable results", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-large", /^[01]$/);
  await page.keyboard.press("Control+k");
  const search = page.getByRole("textbox", { name: "Find tools" });
  await search.fill("word count");
  await search.press("Enter");
  await expect(page).toHaveURL(/word-count$/);
  await page.getByRole("button", { name: "Focus", exact: true }).click();
  await expect(page.locator(".topbar")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator(".topbar")).toBeVisible();
  await page.getByText("Batch processing", { exact: true }).click();
  await page.getByLabel("Batch data").fill("$text\nfirst row\nsecond one here");
  await page.getByRole("button", { name: "Run batch" }).click();
  await expect(page.locator(".result-table tbody tr")).toHaveCount(2);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /word-count-results.json/ }).click();
  const output = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  expect(
    output.map((r: { Result: string }) => JSON.parse(r.Result)[0].Value),
  ).toEqual([2, 3]);
});

test("QR batch produces images and a single export opens directly in a compatible editor", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/tools/qr-code");
  const batch = page.locator(".batch-panel");
  await batch.locator("summary").click();
  await batch.getByRole("button", { name: "Batch example" }).click();
  await batch.getByRole("button", { name: "Run batch" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /qr-code-files.zip/ }).click();
  const images = Object.values(
    unzipSync(await readFile(await (await download).path())),
  );
  expect(images).toHaveLength(2);
  for (const bytes of images)
    expect([...bytes.slice(0, 4)]).toEqual([137, 80, 78, 71]);
  await batch.locator("summary").click();
  await page.getByRole("button", { name: "Use sample" }).click();
  await page.getByRole("button", { name: "Run tool" }).click();
  await page
    .getByRole("button", { name: "Use result in another tool" })
    .click();
  const options = page.getByRole("dialog", { name: "Compatible tools" });
  await expect(options.getByRole("button", { name: "Merge PDF" })).toHaveCount(
    0,
  );
  await options
    .getByRole("button", { name: "Image Compressor", exact: true })
    .click();
  await expect(page.locator(".processor-files")).toContainText("qr-code.png");
  await page.getByRole("button", { name: "High detail" }).click();
  await expect(page.getByLabel("Quality (1–100)")).toHaveValue("92");
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.locator(".output-download")).toContainText(/webp/i);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
test("source-aware file routing and custom formatting keep code inert", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-large", /^[01]$/);
  const source = "window.shouldNotRun=true;function sum(a,b){return a+b}";
  await page.getByLabel("Choose files", { exact: true }).setInputFiles({
    name: "example.js",
    mimeType: "text/javascript",
    buffer: Buffer.from(source),
  });
  const actions = page.getByRole("group", { name: "Tools for example.js" });
  await expect(actions.getByText("SQL Formatter")).toHaveCount(0);
  await actions.getByRole("button", { name: "JavaScript Formatter" }).click();
  await expect(page.locator(".lab textarea")).toHaveValue(source);
  await page.getByLabel("Indent").selectOption("4");
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.locator("pre.answer")).toContainText(
    /\n    return a \+ b;/,
  );
  expect(
    await page.evaluate(() => Reflect.get(window, "shouldNotRun")),
  ).toBeUndefined();
});

test("UTF-8 import and individual batch exports can be reused without inserting files in the original input", async ({
  page,
}) => {
  await page.goto("/tools/qr-code");
  await expect(page.locator("html")).toHaveAttribute("data-large", /^[01]$/);
  await page
    .getByLabel("Open local file")
    .setInputFiles({
      name: "message.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Hello, world"),
    });
  await expect(page.getByLabel("Source text", { exact: true })).toHaveValue(
    "Hello, world",
  );
  await page.locator(".batch-panel summary").click();
  await page.getByLabel("Batch data").fill("$text\nfirst\nsecond");
  await page.getByLabel("Batch data").press("Control+Enter");
  await page
    .getByRole("button", { name: "Use result in another tool" })
    .click();
  const options = page.getByRole("dialog", { name: "Compatible tools" });
  await options
    .getByLabel("Continue with")
    .selectOption({ label: "qr-code-results.json" });
  await options
    .getByRole("button", { name: "JSON Formatter", exact: true })
    .click();
  await expect(page.getByLabel("Source text", { exact: true })).toHaveValue(
    /1-1-qr-code.png/,
  );
});

test("batch template round-trips through Excel import and the tool worker on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/tools/word-count");
  await page.locator("html[data-large]").waitFor();
  const batch = page.locator(".batch-panel");
  await batch.locator("summary").click();
  const template = page.waitForEvent("download");
  await batch.getByRole("button", { name: "Excel template" }).click();
  const xlsx = await template;
  expect(xlsx.suggestedFilename()).toBe("word-count-template.xlsx");
  await batch
    .getByLabel("Import batch file")
    .setInputFiles({
      name: "example.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: await readFile(await xlsx.path()),
    });
  await expect(batch.getByLabel("Batch data")).toHaveValue(/^"\$text"\n".+"/);
  await batch.getByRole("button", { name: "Run batch" }).click();
  await expect(page.locator(".result-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".result-table tbody")).toContainText("Words");
  await page.getByLabel("Result format", { exact: true }).selectOption("XLSX");
  const result = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save export" }).click();
  expect(
    Object.keys(unzipSync(await readFile(await (await result).path()))),
  ).toContain("xl/worksheets/sheet1.xml");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await batch
    .getByLabel("Import batch file")
    .setInputFiles({
      name: "broken.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from("not a workbook"),
    });
  await expect(batch.getByRole("alert")).toBeVisible();
  await expect(batch.getByRole("button", { name: "Run batch" })).toBeDisabled();
});
