import { test, expect } from "@playwright/test";
import { cardPath } from "../../src/lib/public-pages";
import sharp from "sharp";
test("crawlers see complete cards in raw HTML and fetch the exact public JPEG", async ({
  request,
  baseURL,
}) => {
  test.setTimeout(150000);
  for (const [path, agent] of [
    ["/", "Twitterbot/1.0"],
    ["/tools/pdf-merge", "facebookexternalhit/1.1"],
    ["/tools/image-convert", "WhatsApp/2.24"],
    ["/categories/data", "LinkedInBot/1.0"],
    ["/tools", "Slackbot-LinkExpanding 1.0"],
    ["/workflows/csv", "Twitterbot"],
    ["/about", "Twitterbot"],
  ]) {
    const headers = { "User-Agent": agent };
    const response = await request.get(path + "?utm_source=test", { headers });
    expect(response.status()).toBe(200);
    const html = await response.text(),
      head = html.split("</head>")[0];
    const expected = new URL(path, baseURL);
    const url = head.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? "";
    expect(new URL(url).href).toBe(expected.href);
    const image = new URL(cardPath(path), baseURL).href;
    expect(head.split('rel="canonical"')).toHaveLength(2);
    expect(head).toContain('rel="canonical" href="' + url + '"');
    for (const field of [
      'property="og:title"',
      'property="og:description"',
      'property="og:url" content="' + url + '"',
      'property="og:image" content="' + image + '"',
      'property="og:image:width" content="1200"',
      'property="og:image:height" content="630"',
      'name="twitter:card" content="summary_large_image"',
      'name="twitter:image" content="' + image + '"',
      'name="twitter:image:alt"',
      "Local browser tools",
      "max-image-preview:large",
    ])
      expect(
        head.replaceAll("preview: large", "preview:large").includes(field),
        path + " " + field,
      ).toBeTruthy();
    expect(head).not.toContain("noindex");
    if (path.startsWith("/tools/")) {
      expect(head).toMatch(/Files stay on your device|without uploading/);
      expect(html).toContain('"@type":"BreadcrumbList"');
      expect(html).toContain('"@type":"WebApplication"');
    }
    const pic = await request.get(image, { headers });
    expect(pic.status()).toBe(200);
    expect(pic.headers()["content-type"]).toContain("image/jpeg");
    expect(await sharp(await pic.body()).metadata()).toMatchObject({
      width: 1200,
      height: 630,
      format: "jpeg",
    });
  }
});
test("robots, sitemap and private pages use consistent indexing signals", async ({
  request,
  baseURL,
}) => {
  const sitemap = new URL("/sitemap.xml", baseURL).href;
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Sitemap: " + sitemap);
  const xml = await (await request.get("/sitemap.xml")).text();
  const links = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), (v) => v[1]);
  expect(new Set(links).size).toBe(links.length);
  for (const url of [
    "/",
    "/workflows/csv",
    "/workflows/csv-cleanup",
    "/tools",
    "/tools/pdf-editor",
    "/categories/pdf",
  ])
    expect(links).toContain(new URL(url, baseURL).href);
  for (const url of ["/community", "/workbench", "/owner", "/recent", "/settings", "/saved"]) {
    expect(links).not.toContain(new URL(url, baseURL).href);
    const html = await (
      await request.get(url, { headers: { "User-Agent": "Twitterbot" } })
    ).text();
    expect(html).toContain('name="robots" content="noindex');
  }
});
test("production aliases preserve paths and query strings on redirect", async ({
  request,
  baseURL,
}) => {
  test.skip(
    !baseURL?.startsWith("http://127.0.0.1"),
    "Only simulate proxy headers on a local server",
  );
  for (const [host, scheme] of [
    ["www.noxtez.com", "https"],
    ["noxtez.com", "http"],
  ]) {
    const res = await request.get("/tools/pdf-merge?src=shared", {
      headers: { host, "x-forwarded-proto": scheme },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(308);
    expect(res.headers().location).toBe(
      "https://noxtez.com/tools/pdf-merge?src=shared",
    );
  }
});
