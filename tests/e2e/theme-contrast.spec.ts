import { test, expect } from "@playwright/test";

test("explicit themes override dark OS and persist", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/settings");
  const canvas = page.locator(".shell.pearl");
  const pearl = /^rgba\(252, 246, 242, 0\.93\d*\)$/;
  for (const [name, color] of [
    ["White", pearl],
    ["Jet black", /^rgba\(23, 21, 20, 0\.96\d*\)$/],
  ] as const) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(canvas).toHaveCSS("background-color", color);
    await page.reload();
    await expect(canvas).toHaveCSS("background-color", color);
  }
  await page.getByRole("button", { name: "Toggle dark mode" }).click();
  await expect(canvas).toHaveCSS("background-color", pearl);
});
