import assert from "node:assert/strict";
import test from "node:test";
import { tools, toolPath, categories } from "../src/lib/catalog";
import { brand, siteUrl } from "../src/lib/brand";
import {
  absolute,
  toolMetadata,
  destinationMetadata,
  jsonLd,
  breadcrumbs,
  relatedTools,
} from "../src/lib/seo";
import {
  catalogPaths,
  cardPath,
  destinations,
  tagline,
} from "../src/lib/public-pages";

test("published categories remain traversable after tools are hidden", () => {
  const published = tools.filter((_, i) => i % 3 === 0);
  const ids = new Set(published.map(tool => tool.id));
  for (const category of categories) {
    const group = published.filter(tool => tool.category === category.id);
    group.forEach((tool, i) => {
      const links = relatedTools(tool, published);
      assert.ok(links.every(item => item.id !== tool.id && ids.has(item.id)));
      if (group.length > 1) assert.ok(links.includes(group[(i + 1) % group.length]));
    });
  }
});

test("each published destination gets one absolute share URL and a distinct card", () => {
  const paths = catalogPaths(tools, true);
  assert.equal(
    new Set(paths).size,
    tools.length + categories.length + Object.keys(destinations).length - 2,
  );
  assert.equal(new Set(paths.map(cardPath)).size, paths.length);
  for (const path of paths)
    assert.match(cardPath(path), /^\/share\/v\d+\/[a-z0-9/-]+\.jpg$/);
  for (const key of Object.keys(
    destinations,
  ) as (keyof typeof destinations)[]) {
    const data = destinationMetadata(key);
    assert.equal(data.alternates?.canonical, new URL(key, siteUrl).href);
    assert.equal(data.openGraph?.url, data.alternates?.canonical);
    assert.match(String(data.twitter?.title), /Local browser tools/);
    assert.equal(data.openGraph?.siteName, brand + " Tools");
    assert.deepEqual(data.openGraph?.images, data.twitter?.images);
    assert.equal((data.openGraph?.images as Array<{ url: string }>)[0].url, absolute(cardPath(key)));
  }
});
test("tool titles, descriptions and canonical links are unique across the registry", () => {
  const titles = new Set(),
    descriptions = new Set();
  for (const tool of tools) {
    const meta = toolMetadata(tool);
    const path = toolPath(tool.id);
    assert.equal(meta.alternates?.canonical, absolute(path));
    assert.equal(meta.openGraph?.url, absolute(path));
    const social = String(meta.openGraph?.title);
    assert.ok(social.includes(brand) && social.includes(tagline));
    assert.equal(meta.twitter?.title, social);
    assert.ok(meta.description?.trim());
    assert.ok(Array.isArray(meta.openGraph?.images));
    assert.deepEqual(meta.openGraph.images, meta.twitter?.images);
    const image = meta.openGraph.images[0];
    assert.ok(typeof image === "object" && "url" in image);
    assert.equal(image.url, absolute(cardPath(path)));
    titles.add(JSON.stringify(meta.title));
    descriptions.add(meta.description);
  }
  assert.equal(titles.size, tools.length);
  assert.equal(descriptions.size, tools.length);
});
test("sitemap follows owner settings and excludes private and unavailable pages", () => {
  const hidden = catalogPaths(
    tools.filter((t) => !["pdf", "data"].includes(t.category)),
    false,
  );
  for (const path of [
    "/categories/pdf",
    "/tools/pdf-merge",
    "/tez",
    "/owner",
    "/saved",
    "/settings",
    "/recent",
    "/workflows/csv",
    "/workflows/csv-cleanup",
  ])
    assert.ok(!hidden.includes(path), path);
  for (const path of ["/workbench", "/community"] as const) {
    assert.ok(!hidden.includes(path));
    assert.deepEqual(destinationMetadata(path).robots,{index:false,follow:true});
  }
  assert.deepEqual(
    catalogPaths([], false).filter((path) => path.startsWith("/categories/")),
    [],
  );
});
test("structured breadcrumbs cannot close a script element", () => {
  const serialized = jsonLd(breadcrumbs([["A </script> & B", "/"]])).__html;
  assert.ok(!serialized.includes("<"));
  assert.equal(
    JSON.parse(serialized).itemListElement[0].name,
    "A </script> & B",
  );
});
