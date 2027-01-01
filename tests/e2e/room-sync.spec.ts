import { test, expect } from "@playwright/test";
test("room drafts stay separate, idle streams skip duplicate fetches and pause while hidden", async ({
  page,
}) => {
  const rooms = ["Ideas", "Shop"].map((title) => ({
    title,
    slug: title.toLowerCase(),
    active: true,
    description: "Test room",
  }));
  let reads = 0;
  await page.route("**/api/community**", (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.has("room")) {
      reads++;
      return route.fulfill({
        json: { version: "4", messages: [], before: null },
      });
    }
    return route.fulfill({
      json: {
        rooms,
        available: true,
        me: {
          id: "1",
          username: "maker",
          display_name: "Maker",
          avatar: "blue",
        },
      },
    });
  });
  await page.addInitScript(() => {
    const testState = { count: 0, starts: 0 };
    Object.assign(window, {
      testState,
      EventSource: class {
        onmessage?: (e: { data: string }) => void;
        constructor() {
          testState.count++;
          testState.starts++;
          setTimeout(() => this.onmessage?.({ data: "4" }), 50);
        }
        close() {
          testState.count--;
        }
      },
    });
  });
  await page.goto("/community");
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
  const input = page.getByRole("textbox", { name: "Write a message" });
  await input.fill("Ideas only");
  await page.locator(".room-links button").nth(1).click();
  await expect(input).toHaveValue("");
  await input.fill("Shop only");
  await page.locator(".room-links button").nth(0).click();
  await expect(input).toHaveValue("Ideas only");
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
  const visibility = async (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, "hidden", {
        value: h,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
      return (window as unknown as { testState: { count: number } }).testState
        .count;
    }, hidden);
  expect(await visibility(true)).toBe(0);
  expect(await visibility(false)).toBe(1);
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
  expect(reads).toBe(3);
});
