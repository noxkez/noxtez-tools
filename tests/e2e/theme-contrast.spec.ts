import {test,expect} from "@playwright/test";

test("explicit themes override dark OS and persist",async({page})=>{
  await page.emulateMedia({colorScheme:"dark"});
  await page.goto("/settings");
  const canvas=page.locator(".workspace").first();
  for(const [name,color] of [["White","rgb(255, 255, 255)"],["Jet black","rgb(0, 0, 0)"]]){
    await page.getByRole("button",{name,exact:true}).click();
    await expect(canvas).toHaveCSS("background-color",color);
    await page.reload();
    await expect(canvas).toHaveCSS("background-color",color);
  }
  await page.getByRole("button",{name:"Toggle dark mode"}).click();
  await expect(canvas).toHaveCSS("background-color","rgb(255, 255, 255)");
});
