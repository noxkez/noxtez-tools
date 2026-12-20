import { expect, test } from "@playwright/test";

test("Noxtez artwork follows light, dark, and system themes",async({page,request})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({colorScheme:"light"});
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-large",/^[01]$/);
  const brand=page.getByRole("complementary",{name:"Sidebar"}).getByRole("link",{name:"Noxtez home"});
  const mark=brand.locator(".noxtez-logo"), word=brand.getByText("Noxtez",{exact:true});
  await expect(mark).toBeVisible();
  await expect(word).toBeVisible();
  const light=await mark.evaluate(node=>getComputedStyle(node).color);
  await page.emulateMedia({colorScheme:"dark"});
  await expect.poll(()=>mark.evaluate(node=>getComputedStyle(node).color)).not.toBe(light);
  await expect(page.getByRole("contentinfo").getByRole("link",{name:"Noxtez home"}).locator(".noxtez-logo")).toBeVisible();
  await page.getByRole("button",{name:"Collapse sidebar"}).click();
  await expect(brand).toBeHidden();
  const header=page.getByRole("banner").getByRole("link",{name:"Noxtez home"});
  await expect(header.getByText("Noxtez",{exact:true})).toBeVisible();
  await page.emulateMedia({colorScheme:"light"});
  await expect(header.locator(".noxtez-logo")).toHaveCSS("color",light);
  await expect(page.getByRole("complementary",{name:"Sidebar"}).getByRole("button",{name:"Buy me a coffee",exact:true})).toBeVisible();
  for(const path of ["/noxtez-mark.svg","/noxtez-wordmark.svg","/noxtez-mark-light.svg","/noxtez-wordmark-light.svg","/icon.svg","/app-icon-192.png","/app-icon-512.png","/app-icon-maskable.png"]){
    const res=await request.get(path);
    expect(res.ok(),path).toBeTruthy();
    expect(res.headers()["content-type"],path).toMatch(/image\/(svg\+xml|png)/);
  }
});

for(const width of [320,390]){
  test(`Noxtez brand remains visible in the ${width}px header and drawer`,async({page})=>{
    await page.setViewportSize({width,height:820});
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-large",/^[01]$/);
    const header=page.getByRole("banner");
    await expect(header.getByRole("link",{name:"Noxtez home"}).locator(".noxtez-logo")).toBeVisible();
    expect(await header.evaluate(bar=>bar.scrollWidth-bar.clientWidth)).toBeLessThanOrEqual(1);
    await page.getByRole("button",{name:"Open navigation"}).click();
    const drawer=page.getByRole("dialog",{name:"Noxtez navigation"});
    await expect(drawer.locator(".noxtez-logo")).toBeVisible();
    await expect(drawer.getByText("Noxtez",{exact:true})).toBeVisible();
  });
}

test("a narrow desktop keeps one reachable full wordmark without clipping its header controls",async({page})=>{
  await page.setViewportSize({width:701,height:840});
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-large",/^[01]$/);
  const header=page.getByRole("banner");
  const side=page.getByRole("complementary",{name:"Sidebar"});
  await expect(side).toBeHidden();
  await expect(header.getByRole("link",{name:"Noxtez home"})).toBeVisible();
  expect(await header.evaluate(node=>node.scrollWidth-node.clientWidth)).toBeLessThanOrEqual(1);
  await expect(page.getByRole("navigation",{name:"Quick navigation"}).getByRole("button",{name:/search .* tools/i})).toBeInViewport();
  await expect(header.getByRole("button",{name:"Toggle dark mode"})).toBeInViewport();
  await header.getByRole("button",{name:"Open navigation"}).click();
  await expect(page.getByRole("navigation",{name:"Mobile navigation"}).getByRole("button",{name:"Buy me a coffee"})).toBeVisible();
});
