import { test, expect, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function open(p: Page, id: string) {
  await p.goto("/tools/" + id);
  await p.locator("html[data-large]").waitFor();
}
async function checkWidth(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(p.viewportSize()!.width + 1);
}
async function download(p: Page, label: string) {
  const pending = p.waitForEvent("download");
  await button(p, label).click();
  return readFile(await (await pending).path());
}
async function ready(p: Page) {
  await expect(p.locator(".pdf-editor")).toHaveAttribute("aria-busy", "false", {
    timeout: 50000,
  });
  expect(await p.locator(".pdf-editor [role=alert]").allTextContents()).toEqual(
    [],
  );
}
for (const phone of [false, true]) {
  test.describe(phone ? "Touch phone" : "Desktop", () => {
    async function capture(p: Page, name: string) {
      if (!process.env.STUDIO_PREVIEWS) return;
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await p.screenshot({
        path:
          "test-results/studio-" +
          name +
          (phone ? "-mobile" : "-desktop") +
          ".png",
        animations: "disabled",
      });
    }
    test.use({
      viewport: phone
        ? { width: 375, height: 812 }
        : { width: 1440, height: 940 },
      hasTouch: phone,
      isMobile: phone,
    });
    test.setTimeout(220000);
    test("PDF reorders real sheets, duplicates annotations and preserves dimensions", async ({
      page: p,
    }) => {
      const doc = await PDFDocument.create();
      doc
        .addPage([380, 500])
        .drawText("First line", { x: 45, y: 360, size: 18 });
      doc.addPage([440, 600]).drawText("Second", { x: 45, y: 360, size: 18 });
      await open(p, "pdf-editor");
      if (process.env.STUDIO_PREVIEWS) {
        await ready(p);
        if (!phone) await expect(p.locator(".page-shelf img")).toHaveCount(3);
        await capture(p, "pdf");
      }
      await p.getByLabel("Open local file").setInputFiles({
        name: "pages.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from(await doc.save()),
      });
      await ready(p);
      const mode = p.getByLabel("Editing tool");
      await mode.selectOption("Edit text");
      await p.getByLabel("Find on page").fill("first");
      await button(p, "Next match").click();
      await expect(p.getByLabel("Replacement")).toHaveValue("First line");
      await mode.selectOption("Note");
      await p.getByLabel("Comment").fill("Review");
      await p
        .getByLabel("PDF page preview")
        .click({ position: { x: 54, y: 64 } });
      await ready(p);
      await mode.selectOption("Select objects");
      await p
        .getByLabel("Added objects on this page")
        .selectOption({ label: "Note: Review #1" });
      for (const action of [
        "Duplicate layer",
        "Send to back",
        "Duplicate page",
        "Move page later",
      ]) {
        await button(p, action).click();
        await ready(p);
      }
      await checkWidth(p);
      const result = await PDFDocument.load(await download(p, "Download PDF"));
      expect(result.getPages().map((x) => x.getWidth())).toEqual([
        380, 440, 380,
      ]);
      for (const index of [0, 2])
        expect(result.getPage(index).node.Annots()?.size()).toBe(2);
      await button(p, "Undo").click();
      await ready(p);
      const undo = await PDFDocument.load(await download(p, "Download PDF"));
      expect(undo.getPages().map((x) => x.getWidth())).toEqual([380, 380, 440]);
    });
    test("photo layers render in exported pixels, with order and undo", async ({
      page: p,
    }) => {
      await open(p, "photo-editor");
      const buffer = await sharp({
        create: { width: 480, height: 240, channels: 3, background: "#efefef" },
      })
        .png()
        .toBuffer();
      await p
        .getByLabel("Open local file")
        .setInputFiles({ name: "image.png", mimeType: "image/png", buffer });
      if (phone) await p.getByLabel("Editing panel").selectOption("Layers");
      else await button(p, "Layers").click();
      await button(p, "Add box").click();
      await button(p, "Add ellipse").click();
      await p.getByLabel("Layer color").fill("#ff0000");
      const pixel = async () =>
        Array.from(
          await sharp(await download(p, "Download PNG"))
            .removeAlpha()
            .extract({ left: 240, top: 120, width: 1, height: 1 })
            .raw()
            .toBuffer(),
        );
      expect(await pixel()).toEqual([255, 0, 0]);
      await button(p, "Lower").click();
      expect(await pixel()).toEqual([40, 100, 255]);
      await button(p, "Undo").click();
      expect(await pixel()).toEqual([255, 0, 0]);
      await button(p, "Add title").click();
      await p.getByLabel("Layer text").fill("Preview");
      await checkWidth(p);
      await capture(p, "photo");
    });
    test("video timeline and animated overlay export playable WebM", async ({
      page: p,
    }) => {
      await open(p, "video-editor");
      await p
        .getByLabel("Open local file")
        .setInputFiles("tests/fixtures/video-inspection/color-bars.webm");
      await expect(button(p, "Export WebM")).toBeEnabled();
      await expect(p.locator(".frame-strip button")).toHaveCount(8);
      await expect
        .poll(() =>
          p
            .locator(".frame-strip canvas")
            .first()
            .evaluate(
              (c: HTMLCanvasElement) =>
                c.getContext("2d")!.getImageData(65, 38, 1, 1).data[3],
            ),
        )
        .toBe(255);
      await p.locator(".frame-strip button").nth(2).click();
      await expect
        .poll(async () =>
          Number(await p.getByLabel("Video playhead").inputValue()),
        )
        .toBeGreaterThan(0.25);
      if (phone) await p.getByLabel("Editing panel").selectOption("Layers");
      else await button(p, "Layers").click();
      await button(p, "Add box").click();
      await p.getByLabel("Layer color").fill("#ff00ff");
      await p.getByRole("slider", { name: "Travel X" }).press("ArrowRight");
      await p
        .getByRole("slider", { name: "Fade in and out" })
        .press("ArrowRight");
      await checkWidth(p);
      await capture(p, "video");
      await button(p, "Export WebM").click();
      const result = p.getByLabel("Exported video");
      await expect(result).toBeVisible({ timeout: 45000 });
      await expect
        .poll(() => result.evaluate((v: HTMLVideoElement) => v.readyState))
        .toBeGreaterThanOrEqual(2);
      const rgb = await result.evaluate(async (v: HTMLVideoElement) => {
        await new Promise<void>((resolve) => {
          v.onseeked = () => resolve();
          v.currentTime = 0.65;
        });
        const c = document.createElement("canvas");
        c.width = v.videoWidth;
        c.height = v.videoHeight;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(v, 0, 0);
        return Array.from(
          ctx.getImageData(c.width / 2, c.height / 2, 1, 1).data,
        );
      });
      expect(rgb[0]).toBeGreaterThan(175);
      expect(rgb[1]).toBeLessThan(90);
      expect(rgb[2]).toBeGreaterThan(175);
      expect((await download(p, "Download WebM")).length).toBeGreaterThan(500);
    });
    test("capture and restore settings and organize a tool kit", async ({
      page: p,
    }) => {
      await open(p, "tip");
      const input = p.locator(".processor-form input[type=number]").first();
      await input.fill("110");
      await p.locator(".versions summary").click();
      await p.getByLabel("Variant name").fill("Baseline");
      await button(p, "Capture setup").click();
      await input.fill("50");
      await button(p, "Restore Baseline").click();
      await expect(input).toHaveValue("110");
      await button(p, "Tool kit").click();
      await button(p, "Add current tool").click();
      await p.getByLabel("Find another tool").fill("Merge PDF");
      await p
        .locator(".kit-add")
        .filter({ hasText: "Merge PDF" })
        .first()
        .click();
      await button(p, "Move Merge PDF up").click();
      const urls = (await download(p, "Export links")).toString();
      expect(urls.indexOf("/tools/pdf-merge")).toBeGreaterThan(0);
      expect(urls.indexOf("/tools/pdf-merge")).toBeLessThan(
        urls.indexOf("/tools/tip"),
      );
      await button(p, "Close tool kit").click();
      await checkWidth(p);
    });
  });
}
