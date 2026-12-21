import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "block" });

test("owner publishes homepage sponsor without dates, visitor sees it, then owner pauses and removes it without deleting its slot", async ({
  page,
  browser,
}) => {
  const name = "Northstar Studio";
  test.setTimeout(120_000);
  await page.goto("/owner");
  await page.getByLabel("Owner email").fill("owner@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("synthetic-password-owner-test");
  await page.getByLabel("Authenticator code").fill("123456");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page
    .getByLabel("Owner section", { exact: true })
    .selectOption("Sponsors");
  await page.getByRole("button", { name: "New campaign", exact: true }).click();
  const editor = page.getByRole("form", { name: "Campaign editor" });
  await editor.getByLabel("Sponsor name").fill(name);
  await editor
    .getByLabel("Description")
    .fill("Design systems and icons for product teams.");
  await editor.getByLabel("HTTPS destination").fill("https://example.test/");
  await editor.getByLabel("Homepage slot").selectOption("3");
  await expect(editor.getByLabel("Publishing")).toHaveValue("now");
  await expect(editor.getByLabel("Show for")).toHaveValue("7");
  await expect(editor.getByLabel("Start (your local time)")).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 720 });
  await editor.getByLabel("Publishing").selectOption("schedule");
  await expect(editor.getByLabel("Start (your local time)")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
  await editor.getByLabel("Publishing").selectOption("now");
  await page.setViewportSize({ width: 1440, height: 940 });
  if (process.env.NOXTEZ_PREVIEW_DIR) {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({
      path: process.env.NOXTEZ_PREVIEW_DIR + "/ads-editor.png",
    });
  }
  await editor
    .getByRole("button", { name: "Publish now", exact: true })
    .click();
  await expect(page.getByText("Change saved.", { exact: true })).toBeVisible();
  const visitor = await browser.newPage({
    baseURL: new URL(page.url()).origin,
    serviceWorkers: "block",
  });
  try {
    await visitor.goto("/");
    await expect(
      visitor
        .getByRole("complementary", { name: "Sponsored placements" })
        .getByRole("link", { name }),
    ).toBeVisible();
    await page.bringToFront();
    await expect(page.getByLabel("Owner section", { exact: true })).toHaveValue(
      "Sponsors",
    );
    const existing = page.getByRole("article", { name, exact: true });
    await expect(existing.getByText("Live", { exact: true })).toBeVisible();
    await expect(
      page.locator(".owner-view details, .owner-view [aria-pressed]"),
    ).toHaveCount(0);
    await page.reload();
    await page
      .getByLabel("Owner section", { exact: true })
      .selectOption("Sponsors");
    await expect(existing).toBeVisible();
    for (const [width, height] of [
      [320, 720],
      [390, 844],
      [768, 1024],
      [1440, 930],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo({ top: 0, behavior: "instant" });
      });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
      const overflow = await page
        .locator(".ad-desk button,.ad-desk h3,.ad-desk article,.ad-panel")
        .evaluateAll((els) =>
          els
            .filter((el) => el.scrollWidth > el.clientWidth + 2)
            .map((el) => el.textContent?.slice(0, 90)),
        );
      expect(overflow).toEqual([]);
      if (process.env.NOXTEZ_PREVIEW_DIR && (width === 390 || width === 1440)) {
        const screenshot =
          process.env.NOXTEZ_PREVIEW_DIR +
          (width === 390 ? "/ads-phone.png" : "/ads-desktop.png");
        await page.screenshot({ path: screenshot, animations: "disabled" });
      }
    }
    await expect(
      page.locator('.sidebar a[href="/categories/business"] span').first(),
    ).toHaveText("Business & Finance");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(".theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    if (process.env.NOXTEZ_PREVIEW_DIR) {
      await page.mouse.move(0, 0);
      await page.screenshot({
        path: process.env.NOXTEZ_PREVIEW_DIR + "/ads-dark.png",
        animations: "disabled",
      });
    }
    await page.getByLabel("Filter status").selectOption("Paused");
    await expect(existing).toHaveCount(0);
    await page.getByLabel("Filter status").selectOption("Live");
    await page.getByLabel("Search campaigns").fill("northstar");
    await page.getByLabel("Campaign report format").selectOption("JSON");
    const [report] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export", exact: true }).click(),
    ]);
    const { readFile } = await import("node:fs/promises");
    const rows = JSON.parse(await readFile(await report.path(), "utf-8"));
    expect(rows).toMatchObject([{ Sponsor: name, Slot: 3, Status: "Live" }]);
    await page.getByLabel("Search campaigns").fill("");
    await page.getByLabel("Filter status").selectOption("all");
    await existing.getByRole("button", { name: "Duplicate" }).click();
    await expect(editor.getByLabel("Sponsor name")).toHaveValue(name);
    await editor.getByLabel("Homepage slot").selectOption("3");
    await expect(
      editor.getByRole("button", { name: "Publish now" }),
    ).toBeDisabled();
    await editor.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Edit Slot 03" }).click();
    await expect(editor.getByLabel("Publishing")).toHaveValue("keep");
    await editor.getByLabel("Publishing").selectOption("paused");
    await editor
      .getByRole("button", { name: "Save paused", exact: true })
      .click();
    await expect(existing.getByText("Paused", { exact: true })).toBeVisible();
    await existing.getByRole("button", { name: "Edit ad" }).click();
    await expect(editor.getByLabel("Publishing")).toHaveValue("keep");
    await visitor.reload();
    await expect(
      visitor
        .getByRole("complementary", { name: "Sponsored placements" })
        .getByRole("link", { name }),
    ).toHaveCount(0);
    await page.bringToFront();
    await editor.getByLabel("Publishing").selectOption("now");
    await editor
      .getByRole("button", { name: "Publish now", exact: true })
      .click();
    await expect(existing.getByText("Live", { exact: true })).toBeVisible();
    const capacity = await page
      .getByRole("form", { name: "Homepage ad slots" })
      .locator('input[name="count"]')
      .inputValue();
    let specified = "";
    page.on("request", (req) => {
      if (req.method() !== "POST" || !req.url().endsWith("/api/owner")) return;
      const body = req.postDataJSON();
      if (body?.action === "unpublish-sponsor")
        specified = Object.keys(body).sort().join(",");
    });
    page.once("dialog", async (dialog) => {
      expect(dialog.message()).toContain(name);
      await dialog.dismiss();
    });
    await existing
      .getByRole("button", { name: "Remove sponsor", exact: true })
      .click();
    await expect(existing.getByText("Live", { exact: true })).toBeVisible();
    expect(specified).toBe("");
    await visitor.reload();
    await expect(
      visitor
        .getByRole("complementary", { name: "Sponsored placements" })
        .getByRole("link", { name }),
    ).toBeVisible();
    await page.bringToFront();
    page.once("dialog", async (dialog) => {
      expect(dialog.message()).toContain("slot and campaign history");
      await dialog.accept();
    });
    await existing
      .getByRole("button", { name: "Remove sponsor", exact: true })
      .click();
    await expect(existing.getByText("Paused", { exact: true })).toBeVisible();
    await expect(
      existing.getByRole("button", { name: "Remove sponsor", exact: true }),
    ).toHaveCount(0);
    expect(specified).toBe("action,id");
    await expect(
      page
        .getByRole("form", { name: "Homepage ad slots" })
        .locator('input[name="count"]'),
    ).toHaveValue(capacity);
    await existing.getByRole("button", { name: "Edit ad" }).click();
    await expect(editor.getByLabel("Homepage slot")).toHaveValue("3");
    await visitor.reload();
    await expect(
      visitor
        .getByRole("complementary", { name: "Sponsored placements" })
        .getByRole("link", { name }),
    ).toHaveCount(0);
  } finally {
    await visitor.close();
  }
});
