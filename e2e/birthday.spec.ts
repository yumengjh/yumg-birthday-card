import {expect,test} from "@playwright/test";
test("desktop WebGL open → rotate → close → reopen",async({page})=>{
  await page.setViewportSize({width:1440,height:940});const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));await page.goto("/");
  const stage=page.getByRole("group",{name:/生日贺卡/});await expect(stage).toHaveAttribute("data-renderer","webgl");await page.screenshot({path:"test-results/card-open.png"});
  await stage.focus();await page.keyboard.press("ArrowRight");await expect.poll(()=>stage.evaluate(n=>parseFloat((n as HTMLElement).style.getPropertyValue("--ry")))).toBeGreaterThan(.04);
  await page.keyboard.press("Enter");await expect(stage).toHaveAttribute("data-fold","closed");await expect.poll(()=>stage.evaluate(n=>parseFloat((n as HTMLElement).style.getPropertyValue("--la")))).toBeGreaterThan(3.1);await page.screenshot({path:"test-results/card-closed.png"});
  await page.getByRole("button",{name:"打开贺卡"}).click();await expect(stage).toHaveAttribute("data-fold","open");expect(errors).toEqual([]);
});
test("touch works on a phone-sized viewport",async({browser})=>{
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});const page=await ctx.newPage();await page.goto("/");
  const stage=page.locator(".scene-wrap");await expect(stage).toHaveAttribute("data-renderer","webgl");const r=(await stage.boundingBox())!;
  const cdp=await ctx.newCDPSession(page);const p={x:r.x+r.width*.4,y:r.y+r.height*.55};await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[p]});await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:p.x+65,y:p.y+22}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  await expect.poll(()=>stage.evaluate(n=>parseFloat((n as HTMLElement).style.getPropertyValue("--ry")))).toBeGreaterThan(.14);await page.screenshot({path:"test-results/card-touch.png"});await page.getByRole("button",{name:"合上贺卡"}).tap();await expect(stage).toHaveAttribute("data-fold","closed");expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await ctx.close();
});
test("without WebGL, lightweight paper still folds",async({page})=>{
  await page.addInitScript(()=>{const proto=HTMLCanvasElement.prototype; const get=proto.getContext;Object.defineProperty(proto,"getContext",{value:function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type.includes("webgl"))return null;return Reflect.apply(get,this,[type,...args])}})});
  await page.goto("/");const stage=page.locator(".scene-wrap");await expect(stage).toHaveAttribute("data-renderer","paper");await page.getByRole("button",{name:"合上贺卡"}).click();await expect(stage).toHaveAttribute("data-fold","closed");await expect.poll(()=>stage.evaluate(n=>parseFloat((n as HTMLElement).style.getPropertyValue("--la")))).toBeGreaterThan(3.1);
});
