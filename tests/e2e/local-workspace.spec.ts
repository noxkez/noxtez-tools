import { test, expect, type Page } from "@playwright/test";
import { exportReport, documentFile } from "../../src/engine/result-exports";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
import sharp from "sharp";
async function fixture(name: string, b: Blob) {
  return { name, mimeType: b.type, buffer: Buffer.from(await b.arrayBuffer()) };
}
async function open(p: Page, path: string) {
  p.setDefaultTimeout(18000);
  await p.goto(path);
  await p.locator("html[data-large]").waitFor();
}
async function capture(p: Page, id: string) {
  const viewport = p.viewportSize()!;
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(viewport.width + 1);
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await p.screenshot({
    path: "test-results/desk-" + id + "-" + viewport.width + ".png",
    animations: "disabled",
  });
}
async function download(p: Page, action: string, filename: string) {
  const pending = p.waitForEvent("download", { timeout: 18000 });
  await p.getByRole("button", { name: action, exact: true }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe(filename);
  return unzipSync(await readFile(await file.path()));
}
for (const phone of [false, true])
  test.describe(phone ? "Phone" : "Desktop", () => {
    test.use({
      viewport: phone
        ? { width: 375, height: 812 }
        : { width: 1440, height: 940 },
      hasTouch: phone,
      isMobile: phone,
    });
    test.setTimeout(160000);
    test("creator builds a real kit with a local image and script", async ({
      page: p,
    }) => {
      await open(p, "/tools");
      await expect(p.locator(".studio-launchers")).toBeVisible();
      await capture(p, "launchers");
      await p
        .locator(".studio-launchers a[href='/tools/creator-studio']")
        .click();
      await expect(p.getByLabel("Headline")).toBeEditable();
      await p.getByLabel("Headline").fill("Inside a design studio");
      await p
        .getByLabel("Caption", { exact: true })
        .fill("This week in the studio");
      await p.getByLabel("Video script").fill("Welcome to the studio");
      await capture(p, "creator");
      await p.getByRole("button", { name: "Toggle dark mode" }).click();
      await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
      await capture(p, "creator-dark");
      await p
        .getByRole("combobox", { name: "Canvas", exact: true })
        .selectOption("2");
      await p.getByLabel("Cover image", { exact: true }).setInputFiles({
        name: "photo.png",
        mimeType: "image/png",
        buffer: await sharp({
          create: {
            width: 180,
            height: 240,
            channels: 3,
            background: "#ff0000",
          },
        })
          .png()
          .toBuffer(),
      });
      await expect(
        p.getByRole("button", { name: "Remove photo" }),
      ).toBeVisible();
      await p.getByLabel("Save as", { exact: true }).fill("Launch");
      const zip = await download(p, "Save kit ZIP", "Launch.zip");
      expect(strFromU8(zip["script.txt"])).toBe("Welcome to the studio");
      expect(strFromU8(zip["caption.txt"])).toBe("This week in the studio");
      expect(await sharp(zip["cover.png"]).metadata()).toMatchObject({
        width: 1080,
        height: 1920,
      });
      const pixel = await sharp(zip["cover.png"])
        .extract({ left: 1, top: 1, width: 1, height: 1 })
        .raw()
        .toBuffer();
      expect(pixel[0]).toBeGreaterThan(115);
      expect(pixel[1]).toBeLessThan(10);
    });
    test("Excel workflows save readable values from actual workbooks", async ({
      page: p,
    }) => {
      const table = [
        ["Product", "Sales"],
        ["Mugs", 20],
        ["Totes", 14],
        ["Mugs", 8],
        ["Prints", 32],
        ["Totes", 14],
      ];
      const a = await fixture(
        "orders.xlsx",
        await exportReport({ title: "Orders", table }, "XLSX"),
      );
      const b = await fixture(
        "latest.ods",
        await exportReport(
          { title: "Orders", table: [table[0], ["Mugs", 50]] },
          "ODS",
        ),
      );
      for (const id of [
        "summary",
        "cleaner",
        "transpose",
        "compare",
        "append",
      ]) {
        await open(p, "/tools/excel-" + id);
        const input = p.getByLabel("Open local file", { exact: true });
        await input.setInputFiles(a);
        if (["compare", "append"].includes(id)) await input.setInputFiles(b);
        const preview = p.locator(".desk-preview table");
        await expect(preview).toContainText(
          {
            summary: "Sum · Sales",
            cleaner: "Prints",
            transpose: "Mugs",
            compare: "Changed",
            append: "latest.ods",
          }[id]!,
        );
        if (id === "summary") {
          await expect(preview).toContainText("28");
          await capture(p, "workbook");
          await p.getByRole("button", { name: "Rename copy" }).click();
          const dialog = p.getByRole("dialog", { name: "Rename copy" });
          await dialog
            .getByRole("textbox", { name: "Save as" })
            .fill("Orders new");
          const pending = p.waitForEvent("download");
          await dialog.getByRole("button", { name: "Download copy" }).click();
          const renamed = await pending;
          expect(renamed.suggestedFilename()).toBe("Orders new.xlsx");
          expect((await readFile(await renamed.path())).equals(a.buffer)).toBe(
            true,
          );
        }
        await p
          .getByRole("textbox", { name: "Save as", exact: true })
          .fill("Quarter one");
        const zip = await download(p, "Download XLSX", "Quarter one.xlsx");
        expect(strFromU8(zip["xl/worksheets/sheet1.xml"])).toContain("<row");
      }
    });
    test("editable DOCX copy, merge and comparison", async ({ page: p }) => {
      const a = await fixture(
        "proposal.docx",
        await documentFile("", "Timeline\nJuly launch"),
      );
      const b = await fixture(
        "revision.docx",
        await documentFile("", "Timeline\nAugust launch"),
      );
      for (const id of ["editor", "merge", "compare"]) {
        await open(p, "/tools/docx-" + id);
        const input = p.getByLabel("Open local file", { exact: true });
        await input.setInputFiles(id === "editor" ? [a] : [a, b]);
        if (id === "editor") {
          await p.getByLabel("Find", { exact: true }).fill("July");
          await p.getByLabel("Replace with").fill("August");
          await p.getByRole("button", { name: "Replace all" }).click();
          await expect(p.getByLabel("Document draft")).toHaveValue(
            /August launch/,
          );
        }
        if (id === "compare")
          await expect(p.locator("[data-change=Added]")).toContainText(
            "August",
          );
        if (id === "merge")
          await p.getByRole("button", { name: "Move earlier" }).click();
        const zip = await download(p, "Download DOCX", "docx-" + id + ".docx");
        const body = strFromU8(zip["word/document.xml"]);
        expect(body).toContain("August launch");
        if (id === "merge")
          expect(body.indexOf("August launch")).toBeLessThan(
            body.indexOf("July launch"),
          );
      }
    });
  });
test("owner dashboard collections and previews", async ({ page: p }) => {
  await open(p, "/owner");
  await p.getByLabel("Owner email").fill("owner@example.test");
  await p
    .getByLabel("Password", { exact: true })
    .fill("synthetic-password-owner-test");
  await p.getByLabel("Authenticator code").fill("123456");
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(p.getByRole("button", { name: "Manage catalog" })).toBeVisible();
  await capture(p, "owner");
  await p.getByRole("button", { name: "Manage catalog" }).click();
  await p
    .getByRole("combobox", { name: "Collection", exact: true })
    .selectOption("office");
  await expect(p.getByText("1–10 of 10 tools")).toBeVisible();
  await p
    .getByRole("region", { name: "Word Body Editor" })
    .getByRole("button", { name: "Edit" })
    .click();
  await expect(
    p.getByRole("link", { name: "Preview tool", exact: true }),
  ).toHaveAttribute("href", "/tools/docx-editor");
  await p.setViewportSize({ width: 375, height: 812 });
  await capture(p, "owner");
});
