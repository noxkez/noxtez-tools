import {tools} from "../../src/lib/catalog";
import {expect,test} from "@playwright/test";

test("Home keeps the V2 sponsor rail beside the drop zone on wide displays and stacks it above Quick actions on phones", async({page})=>{
  for(const width of [320,390,768,960,1024,1280,1440,1920]){
    await page.setViewportSize({width,height:900});
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-large",/^[01]$/);
    const drop=page.locator(".launchpad");
    await expect(drop.getByRole("heading",{level:1})).toBeVisible();
    await expect(drop.getByRole("button",{name:"Choose files",exact:true})).toBeVisible();
    const quick=page.getByRole("region",{name:"Quick actions"});
    const board=page.getByRole("complementary",{name:"Sponsored placements"});
    await expect(board).toBeVisible();
    const dropBox=(await drop.boundingBox())!;
    const boardBox=(await board.boundingBox())!;
    const quickBox=(await quick.boundingBox())!;
    if(width<=880){expect(boardBox.y).toBeGreaterThanOrEqual(dropBox.y+dropBox.height-1);expect(quickBox.y).toBeGreaterThanOrEqual(boardBox.y+boardBox.height-1);}
    else {
      expect(boardBox.x).toBeGreaterThanOrEqual(dropBox.x+dropBox.width-1);
      const entryBox=(await page.locator(".desk > .entry").boundingBox())!;
      expect(Math.abs(boardBox.y-entryBox.y)).toBeLessThan(2);
    }
    const cards=board.locator(".ad-tile");
    await expect(cards).toHaveCount(5);
    for(let i=0;i<5;i++){
      await expect(cards.nth(i)).toHaveAttribute("href","/contact?slot="+(i+1)+"#sponsorship");
      const card=(await cards.nth(i).boundingBox())!;
      expect(card.height).toBeGreaterThanOrEqual(width>=1320?89:74);
      if(width>=1320)expect(card.width).toBeGreaterThanOrEqual(300);
      expect(card.x+card.width).toBeLessThanOrEqual(width);
    }
    const categories=page.getByRole("region",{name:"Browse by category",exact:true});
    await expect(categories.getByRole("link",{name:"Browse all tools",exact:true})).toHaveAttribute("href","/tools");
    const counts=await categories.locator('a[href^="/categories/"] small').allTextContents();
    expect(counts.reduce((total,label)=>total+parseInt(label,10),0)).toBe(tools.length);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});
