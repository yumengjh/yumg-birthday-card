import {expect,test,type Locator,type Page} from "@playwright/test";
const pose=async(s:Locator)=>(await s.getAttribute("data-pose"))!.split(",").map(Number);
const same=async(s:Locator,a:number[])=>Math.abs((await pose(s)).reduce((n,x,i)=>n+x*a[i],0));
async function turn(p:Page,key:string,count:number){for(let i=0;i<count;i++)await p.keyboard.press(key)}
test("desktop: continuous 360° on each screen axis, readable back, fold and reset",async({page})=>{
 await page.setViewportSize({width:1440,height:940});await page.emulateMedia({reducedMotion:"reduce"});
 const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));await page.goto("/");
 const stage=page.locator(".scene-wrap");await expect(stage).toHaveAttribute("data-renderer","webgl");await expect(stage).toHaveAttribute("data-facing","front");
 await page.screenshot({path:"test-results/paper-open.png"});const home=await pose(stage);await stage.focus();
 await turn(page,"ArrowRight",12);await expect(stage).toHaveAttribute("data-facing","back");await stage.blur();await page.screenshot({path:"test-results/paper-back.png"});await stage.focus();
 await turn(page,"ArrowRight",12);await expect.poll(()=>same(stage,home)).toBeGreaterThan(.9998);
 await turn(page,"ArrowDown",12);await expect(stage).toHaveAttribute("data-facing","back");await turn(page,"ArrowDown",12);await expect.poll(()=>same(stage,home)).toBeGreaterThan(.9998);
 await turn(page,"ArrowRight",3);await turn(page,"ArrowDown",3);await turn(page,"Shift+ArrowLeft",2);await expect.poll(()=>same(stage,home)).toBeLessThan(.99);await stage.blur();await page.screenshot({path:"test-results/paper-angle.png"});
 await page.getByRole("button",{name:"回正",exact:true}).click();await expect.poll(()=>same(stage,home)).toBeGreaterThan(.9998);
 await page.getByRole("button",{name:"合上贺卡"}).click();await expect(stage).toHaveAttribute("data-fold","closed");await expect.poll(()=>stage.evaluate(n=>parseFloat((n as HTMLElement).style.getPropertyValue("--la")))).toBeGreaterThan(3.1);await page.screenshot({path:"test-results/paper-cover.png"});
 await page.getByRole("button",{name:"展开贺卡"}).click();await expect(stage).toHaveAttribute("data-fold","open");expect(errors).toEqual([]);
});
test("phone touch: repeated swipes can show the back, UI fits",async({browser})=>{
 const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,reducedMotion:"reduce"});const page=await ctx.newPage();await page.goto("/");
 const stage=page.locator(".scene-wrap");await expect(stage).toHaveAttribute("data-renderer","webgl");await expect(stage).toHaveAttribute("data-facing","front");const home=await pose(stage);await page.screenshot({path:"test-results/paper-phone.png"});const r=(await stage.boundingBox())!;
 const cdp=await ctx.newCDPSession(page),pt={x:r.x+r.width*.18,y:r.y+r.height*.48};
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[pt]});
 await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:pt.x+r.width*.62,y:pt.y}]});
 await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 await expect(stage).toHaveAttribute("data-facing","back");
 await page.getByRole("button",{name:"回正",exact:true}).tap();await expect.poll(()=>same(stage,home)).toBeGreaterThan(.9998);
 await page.getByRole("button",{name:"合上贺卡"}).tap();await expect(stage).toHaveAttribute("data-fold","closed");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await ctx.close()
});
test("no WebGL: CSS 3D can flip and fold",async({page})=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.addInitScript(()=>{const proto=HTMLCanvasElement.prototype,get=proto.getContext;Object.defineProperty(proto,"getContext",{value:function(this:HTMLCanvasElement,type:string,...args:unknown[]){if(type.includes("webgl"))return null;return Reflect.apply(get,this,[type,...args])}})});
 await page.goto("/");const stage=page.locator(".scene-wrap");await expect(stage).toHaveAttribute("data-renderer","paper");await expect(stage).toHaveAttribute("data-facing","front");
 await stage.focus();await turn(page,"ArrowDown",12);await expect(stage).toHaveAttribute("data-facing","back");await stage.blur();await page.screenshot({path:"test-results/paper-fallback.png"});
 await page.getByRole("button",{name:"回正",exact:true}).click();await page.getByRole("button",{name:"合上贺卡"}).click();await expect(stage).toHaveAttribute("data-fold","closed");await expect.poll(()=>stage.evaluate(n=>parseFloat((n as HTMLElement).style.getPropertyValue("--la")))).toBeGreaterThan(3.1)
});
