import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const output="qa-artifacts/afterglow-ui";
await mkdir(output,{recursive:true});
const base=process.env.LUEMI_QA_BASE_URL||"http://127.0.0.1:5173";
const browser=await chromium.launch({headless:true,
 ...(process.env.LUEMI_CHROMIUM_PATH?{executablePath:process.env.LUEMI_CHROMIUM_PATH,args:["--no-sandbox"]}:{})});
try{
 for(const [width,height] of [[393,852],[320,640]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1.75,reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/telegram-web-app.js",route=>route.fulfill({contentType:"application/javascript",body:""}));
  await page.addInitScript(()=>{window.Telegram={WebApp:{
   initData:"AFTERGLOW_BROWSER_FIXTURE",colorScheme:"light",ready(){},expand(){},disableVerticalSwipes(){},isVersionAtLeast(){return false;}
  }};});
  await page.route("**/api/**",route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==="/api/health/live")return route.fulfill({json:{status:"ok"}});
   if(["/api/v2/auth/telegram","/api/v2/auth/session","/api/auth/telegram"].includes(path))return route.fulfill({json:{
    user:{id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",firstName:"QA"},csrfToken:"qa_token"
   }});
   if(path==="/api/v3/profile/status")return route.fulfill({json:{state:"draft",publishedRevision:0,approved:0,pending:0,other:0}});
   return route.fulfill({json:{}});
  });
  const shot=async label=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:output+"/"+label+"-"+width+".png",animations:"disabled"});};
  await page.goto(base+"/",{waitUntil:"domcontentloaded"});
  const welcome=page.locator(".afterglow-entry");
  const cover=welcome.locator(".afterglow-cover>img");
  await welcome.getByRole("heading",{name:"Всё начинается с «привет»."}).waitFor();
  await cover.evaluate(img=>img.decode());
  assert.equal(await cover.evaluate(node=>getComputedStyle(node).animationName),"none","reduced motion disables the intro photo animation");
  assert.equal(await welcome.locator(".intro-logo").getAttribute("src"),"/assets/afterglow/luemi.svg");
  await page.locator("#luemi-boot").waitFor({state:"hidden",timeout:14000});
  await welcome.getByRole("button",{name:"Зарегистрироваться",exact:true}).waitFor();
  await shot("welcome");
  await page.goto(base+"/registration-motion-qa.html");
  const form=page.locator(".afterglow-registration");
  await form.getByPlaceholder("Как тебя зовут?").fill("Анна");
  await form.getByPlaceholder("Как тебя зовут?").blur();
  await form.getByRole("button",{name:"Продолжить",exact:true}).waitFor();
  assert.equal(await form.getByRole("progressbar").getAttribute("aria-valuenow"),"1");
  assert.equal(await form.locator(".afterglow-step-dot").count(),7);
  await shot("registration");
  await form.getByRole("button",{name:"Продолжить",exact:true}).click();
  await form.locator('[role=progressbar][aria-valuenow="2"]').waitFor({timeout:4000});
  assert.equal(await form.locator(".afterglow-step-dot[data-state=current]").count(),1);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log("Afterglow Chromium: new welcome art decodes, reduced motion respected, registration advances at 393 and 320 PASS");
}finally{await browser.close();}
