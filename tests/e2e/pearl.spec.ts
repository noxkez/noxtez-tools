import { expect, test } from "@playwright/test";
import { tools } from "../../src/lib/catalog";

test("Pearl keeps mobile search in the dock and studio shortcuts in the drawer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await page.locator("html[data-large]").waitFor();
  await expect(page.locator(".global-search-wrap")).toBeHidden();
  const dock = page.getByRole("navigation", { name: "Quick navigation" });
  await dock.getByRole("button").click();
  await page.getByLabel("Find tools").fill("photo editor");
  await expect(page.locator("#tool-results a").first()).toHaveAttribute(
    "href",
    "/tools/photo-editor",
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Open navigation" }).click();
  const menu = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(
    menu.getByRole("button", { name: "Buy me a coffee" }),
  ).toBeInViewport();
  await expect(
    menu.locator('a[href="/categories/developer"] + a'),
  ).toHaveAttribute("href", "/tools/creator-studio");
  await menu.getByRole("link", { name: "Creator Studio", exact: true }).click();
  await expect(page).toHaveURL(/\/tools\/creator-studio$/);
});

test("a non-JavaScript crawler can reach the tool URLs in the sitemap", async ({
  request,
}) => {
  const site = await request.get("/sitemap.xml");
  expect(site.status()).toBe(200);
  const paths = new Set(
    Array.from(
      (await site.text()).matchAll(/<loc>([^<]+)<\/loc>/g),
      (match) => new URL(match[1]).pathname,
    ),
  );
  const page = await request.get("/tools");
  expect(page.status()).toBe(200);
  const html = (await page.text()).replace(
    /<script\b[^>]*>[\s\S]*?<\/script>/gi,
    "",
  );
  const links = new Set(
    Array.from(
      html.matchAll(/<a\b[^>]*href="(\/tools\/[^"]+)"/g),
      (match) => match[1],
    ),
  );
  const missing = tools.filter(
    (tool) =>
      !links.has("/tools/" + tool.id) || !paths.has("/tools/" + tool.id),
  );
  expect(missing.map((tool) => tool.id)).toEqual([]);
  const missingTool = await request.get("/tools/this-tool-does-not-exist", {
    headers: { "user-agent": "Googlebot" },
  });
  expect(missingTool.status()).toBe(404);
});

test("photo presets sample the local image and update the RGB preview", async ({
  page,
}) => {
  await page.goto("/tools/photo-editor");
  await page
    .getByLabel("Open local file")
    .setInputFiles("public/pearl-folder.webp");
  const presets = page.getByRole("group", { name: "Photo looks" });
  await expect(presets.locator("canvas")).toHaveCount(6);
  await page.setViewportSize({ width: 1100, height: 780 });
  await expect(
    page.getByRole("button", { name: "Download PNG" }),
  ).toBeInViewport();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(
    page
      .getByRole("navigation", { name: "Mobile navigation" })
      .getByRole("link", { name: "Workbench" }),
  ).toBeInViewport();
  await page.keyboard.press("Escape");
  const histogram = page.locator(".pearl-hist canvas");
  const read = () =>
    histogram.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  await expect.poll(async () => (await read()).length).toBeGreaterThan(2500);
  const before = await read();
  await presets.getByRole("button", { name: "Film", exact: true }).click();
  await expect.poll(read).not.toEqual(before);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByLabel("Photo preview")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("motion presets use local video layers and can be removed", async ({
  page,
}) => {
  await page.goto("/tools/video-editor");
  await page
    .getByLabel("Open local file")
    .setInputFiles("tests/fixtures/video-inspection/color-bars.webm");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("Export WebM")).toBeEnabled();
  await button("Layers").click();
  await button("Add title").click();
  for (const name of ["Rise", "Zoom", "Drift"]) {
    await button(name).click();
    await expect(button(name)).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Ease out curve")).toBeVisible();
  }
  await button("Drift").click();
  await expect(page.getByLabel("Ease out curve")).toHaveCount(0);
});
