import { expect, test, type Page, type Locator } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { withWebmDuration } from "../../src/engine/video-clip";

const btn = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function open(page: Page, id: string) {
  await page.goto(id ? "/tools/" + id : "/");
  await page.locator("html[data-large]").waitFor();
}
async function download(page: Page, name: string) {
  const file = page.waitForEvent("download");
  await btn(page, name).click();
  return readFile(await (await file).path());
}
async function draw(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await target.boundingBox())!;
  await page.mouse.move(x + 0.2 * width, y + 0.25 * height);
  await page.mouse.down();
  await page.mouse.move(x + 0.55 * width, y + 0.5 * height, { steps: 8 });
  await page.mouse.up();
}
test("PDF Editor uses real pages, embeds a drawn signature, appends another PDF and fits mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1500, height: 960 });
  await open(page, "pdf-editor");
  const canvas = page.getByLabel("PDF page preview");
  await expect(page.locator(".page-shelf img")).toHaveCount(3, {
    timeout: 30000,
  });
  await expect(btn(page, "Open PDF")).toBeInViewport();
  expect((await canvas.boundingBox())!.height).toBeGreaterThan(450);
  await btn(page, "Sign").click();
  await draw(page, page.getByLabel("Signature pad"));
  await draw(page, canvas);
  await expect(btn(page, "Undo")).toBeEnabled();
  const extra = await PDFDocument.create();
  extra.addPage([200, 330]);
  await page.getByLabel("Append PDF").setInputFiles({
    name: "more.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await extra.save()),
  });
  await expect(page.getByLabel("Page number").locator("option")).toHaveCount(4);
  const saved = await PDFDocument.load(await download(page, "Download PDF"));
  expect(saved.getPageCount()).toBe(4);
  expect(saved.getPage(3).getWidth()).toBe(200);
  expect(saved.getPage(0).node.Resources()?.toString()).toContain("/Image");
  await page.setViewportSize({ width: 620, height: 844 });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  expect((await canvas.boundingBox())!.y).toBeLessThan(345);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(canvas).toBeInViewport();
  expect((await canvas.boundingBox())!.y).toBeLessThan(345);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
test("new PDF can add, remove and undo page edits", async ({ page }) => {
  await open(page, "pdf-create");
  await btn(page, "Add blank page").click();
  const options = page.getByLabel("Page number").locator("option");
  await expect(options).toHaveCount(2);
  page.once("dialog", async (d) => d.accept());
  await btn(page, "Delete page").click();
  await expect(options).toHaveCount(1);
  await btn(page, "Undo").click();
  await expect(options).toHaveCount(2);
  await btn(page, "Redo").click();
  await expect(options).toHaveCount(1);
  const saved = await PDFDocument.load(await download(page, "Download PDF"));
  expect(saved.getPageCount()).toBe(1);
});
test("photo preview and exported pixels follow rotation, caption and collage layout", async ({
  page,
}) => {
  await open(page, "photo-editor");
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 360;
    c.height = 180;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#539";
    ctx.fillRect(0, 0, 360, 180);
    return c.toDataURL().split(",")[1];
  });
  const file = {
    name: "example.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  };
  await page.getByLabel("Open local file").setInputFiles(file);
  await btn(page, "Crop").click();
  await btn(page, "Rotate 90°").click();
  await btn(page, "Text").click();
  await page.getByLabel("Caption", { exact: true }).fill("Sample");
  await expect(page.getByLabel("Photo preview")).toHaveAttribute(
    "width",
    "180",
  );
  const photo = await download(page, "Download PNG");
  expect([photo.readUInt32BE(16), photo.readUInt32BE(20)]).toEqual([180, 360]);
  await open(page, "image-collage");
  await page
    .getByLabel("Open local file")
    .setInputFiles([file, { ...file, name: "second.png" }]);
  await btn(page, "Story").click();
  await expect(page.getByLabel("Collage preview")).toHaveAttribute(
    "height",
    "3200",
  );
  const sheet = await download(page, "Download PNG");
  expect([sheet.readUInt32BE(16), sheet.readUInt32BE(20)]).toEqual([
    1800, 3200,
  ]);
});
test("video editor trims and rotates a local recording and exports playable WebM and available MP4", async ({
  page,
}) => {
  await open(page, "video-editor");
  await page.locator("h1").click();
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 72;
    const ctx = canvas.getContext("2d")!;
    const stream = canvas.captureStream(25);
    const audio = new AudioContext();
    await audio.resume();
    const destination = audio.createMediaStreamDestination();
    const tone = audio.createOscillator(),
      gain = audio.createGain();
    tone.frequency.value = 440;
    gain.gain.value = 0.18;
    tone.connect(gain).connect(destination);
    tone.start();
    stream.addTrack(destination.stream.getAudioTracks()[0]);
    const recorder = new MediaRecorder(stream, {
      mimeType: "video/webm;codecs=vp8,opus",
    });
    const parts: Blob[] = [];
    recorder.ondataavailable = (event) => parts.push(event.data);
    const stopped = new Promise((resolve) => {
      recorder.onstop = resolve;
    });
    const started = performance.now();
    function paint() {
      const t = performance.now() - started;
      ctx.fillStyle = t < 600 ? "#ff0000" : t < 1800 ? "#00cc00" : "#0000ff";
      ctx.fillRect(0, 0, 128, 72);
    }
    paint();
    recorder.start();
    const tick = setInterval(paint, 30);
    await new Promise((resolve) => setTimeout(resolve, 2300));
    clearInterval(tick);
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((track) => track.stop());
    await audio.close();
    return Array.from(new Uint8Array(await new Blob(parts).arrayBuffer()));
  });
  const input = await withWebmDuration(
    new Blob([new Uint8Array(bytes)], { type: "video/webm" }),
    2300,
  );

  await page.getByLabel("Open local file").setInputFiles({
    name: "clip.webm",
    mimeType: "video/webm",
    buffer: Buffer.from(await input.arrayBuffer()),
  });
  await expect(btn(page, "Export WebM")).toBeEnabled();
  await page.getByLabel("Start (s)").fill("0.4");
  await page.getByLabel("End (s)").fill("1.8");
  await btn(page, "Crop").click();
  await btn(page, "Rotate 90°").click();
  await btn(page, "Export WebM").click();
  const player = page.getByLabel("Exported video");
  await expect(player).toBeVisible({ timeout: 25000 });
  await expect
    .poll(() =>
      player.evaluate((v: HTMLVideoElement) => [v.videoWidth, v.videoHeight]),
    )
    .toEqual([72, 128]);
  expect(
    (await download(page, "Download WebM")).subarray(0, 4).toString("hex"),
  ).toBe("1a45dfa3");
  await btn(page, "Export").click();
  const fmt = page.getByLabel("Video format");
  if (await fmt.locator('option[value="MP4"]').isEnabled()) {
    await fmt.selectOption("MP4");
    await btn(page, "Export MP4").click();
    await expect(player).toBeVisible({ timeout: 25000 });
    const file = await download(page, "Download MP4");
    expect(file.toString("ascii", 4, 8)).toBe("ftyp");
    await expect
      .poll(() =>
        player.evaluate((v: HTMLVideoElement) => [v.videoWidth, v.videoHeight]),
      )
      .toEqual([72, 128]);
    console.log("MP4 playback verified");
  } else await expect(page.getByText(/MP4 needs H.264/)).toBeVisible();
});
test("Home returns to the upload area and the bot restores keyboard focus", async ({
  page,
}) => {
  await open(page, "");
  await expect(page.locator(".coffee-strip img")).toBeVisible();
  await page.evaluate(() =>
    scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
  );
  await page.getByRole("link", { name: "Home", exact: true }).first().click();
  await expect(page.locator(".launchpad")).toBeInViewport();
  const orb = btn(page, "Open Tez chat");
  await orb.click();
  await expect(btn(page, "Close Tez")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(orb).toBeFocused();
});
test("result rows filter, sort, download and compare locally", async ({
  page,
}) => {
  await open(page, "word-count");
  await page.getByLabel("Source text").fill("Hello world");
  await btn(page, "Run tool").click();
  await btn(page, "Pin for comparison").click();
  await page.locator(".result-table th button").first().click();
  await expect(page.locator(".result-table th").first()).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
  await page.getByLabel("Filter rows").fill("Words");
  const rows = JSON.parse((await download(page, "Export JSON")).toString());
  expect(rows).toHaveLength(1);
  await page.getByLabel("Source text").fill("More words here");
  await btn(page, "Run tool").click();
  await expect(page.locator(".comparison")).toContainText("Result changed");
  await btn(page, "Remove pin").click();
  await expect(page.locator(".comparison")).toHaveCount(0);
});
