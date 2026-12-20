import {expect,test} from "@playwright/test";

for(const width of [320,390]){
  test(`the ${width}px Home tray keeps privacy compact and readable and static 3D visible before and after file selection`,async({page})=>{
    await page.setViewportSize({width,height:844});
    await page.emulateMedia({reducedMotion:"reduce"});
    const transfers:string[]=[];
    page.on("request",request=>{
      if(request.url().includes("static-tray-example")||request.postData()?.includes("privacy-fixture-marker"))transfers.push(request.url());
    });
    await page.goto("/");
    const banner=page.getByText("Files stay on this device",{exact:true});
    await expect(banner).toBeVisible();
    const size=await banner.evaluate(node=>Number.parseFloat(getComputedStyle(node).fontSize));
    expect(size).toBeGreaterThanOrEqual(13);
    expect(size).toBeLessThanOrEqual(14);
    const strip=(await banner.boundingBox())!;
    expect(strip.height).toBeLessThanOrEqual(50);
    const before=page.locator(".artbutton img");
    await expect(before).toBeVisible();
    await expect(before).toHaveAttribute("alt","");
    await expect(before).toHaveCSS("animation-name","none");
    await expect(before).toHaveCSS("transform","none");
    await expect(page.getByRole("button",{name:"Choose files",exact:true})).toBeEnabled();
    await page.getByLabel("Choose files",{exact:true}).setInputFiles({name:"static-tray-example.csv",mimeType:"text/csv",buffer:Buffer.from("id,name\n1,privacy-fixture-marker")});
    const after=page.locator(".tray-art");
    await expect(after).toBeVisible();
    await expect(after.locator("img")).toHaveAttribute("alt","");
    await expect(after.getByRole("button")).toHaveCount(0);
    const add=page.getByRole("button",{name:"Add more files"});
    await expect(add).toBeVisible();
    const artBox=(await after.boundingBox())!;
    const addBox=(await add.boundingBox())!;
    expect(artBox.x+artBox.width<=addBox.x+1 || artBox.y+artBox.height<=addBox.y+1).toBe(true);
    await expect(page.getByText("static-tray-example.csv",{exact:true})).toBeVisible();
    await expect(page.getByRole("button",{name:"Open in Workbench"})).toBeVisible();
    await expect(page.getByRole("button",{name:"Save tray in this browser"})).toBeEnabled();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    expect(transfers).toEqual([]);
  });
}
