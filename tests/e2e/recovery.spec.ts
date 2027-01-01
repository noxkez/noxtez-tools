import {test,expect} from "@playwright/test";
test("directory and sitemap agree on every tool without JavaScript",async({request,baseURL})=>{
  const sitemap=await (await request.get("/sitemap.xml")).text();
  const res=await request.get("/tools",{headers:{"User-Agent":"Googlebot"}});
  expect(res.status()).toBe(200);
  const html=await res.text();
  expect(html).toContain('"@type":"CollectionPage"');
  const listed=new Set(Array.from(html.matchAll(/href="(\/tools\/[^"?#]+)"/g),m=>new URL(m[1],baseURL).href));
  const published=new Set(Array.from(sitemap.matchAll(/<loc>([^<]+\/tools\/[^<]+)<\/loc>/g),m=>m[1]));
  expect(listed.size).toBeGreaterThan(1000);
  expect(listed).toEqual(published);
});
test("missing tool keeps HTTP 404 and offers keyboard puzzle and recovery",async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const res=await page.goto("/tools/never-a-real-tool");
  expect(res?.status()).toBe(404);
  await expect(page.locator('meta[name=robots]').first()).toHaveAttribute("content",/noindex/);
  const star=(n:number)=>page.getByRole("button",{name:"Star "+n,exact:true});
  await star(1).press("Enter");
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  for(const n of [1,5,9])await star(n).click();
  await expect(page.getByText("Solved! Moves · 3")).toBeVisible();
  await page.getByRole("button",{name:"Next puzzle"}).click();
  await expect(page.getByText("Moves · 0")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("link",{name:"Browse available tools"}).click();
  await expect(page).toHaveURL(/\/tools$/);
});
