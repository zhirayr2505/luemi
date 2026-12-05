/** Synthetic Telegram fullscreen handshake regression.
 * Covers the first cinematic paint, not physical Android/WKWebView. */
import assert from "node:assert/strict";
import {chromium} from "playwright";
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({
 viewport:{width:412,height:740},isMobile:true,hasTouch:true,
 deviceScaleFactor:2.5,
 userAgent:"Mozilla/5.0 (Linux; Android 16; SM-A556E) AppleWebKit/537.36 Chrome/145.0 Mobile Safari/537.36"
});
const failures=[];
page.on("pageerror",error=>failures.push(error.message));
try{
 await page.route("**/telegram-web-app.js",route=>
  route.fulfill({status:200,contentType:"application/javascript",body:`
    window.__tgListeners={};
    window.Telegram={WebApp:{
     initData:"LUEMI_FULLSCREEN_QA",isFullscreen:false,colorScheme:"dark",
     ready(){},expand(){},disableVerticalSwipes(){},
     isVersionAtLeast(){return true;},
     requestFullscreen(){
      window.__earlyFullscreenProbe={rootExists:!!document.getElementById("root"),called:true};
     },
     onEvent(name,fn){(window.__tgListeners[name]??=[]).push(fn);},
     offEvent(name,fn){window.__tgListeners[name]=(window.__tgListeners[name]??[]).filter(x=>x!==fn);},
     setHeaderColor(){},setBackgroundColor(){},setBottomBarColor(){}
    }};
   `}));
 await page.route("**/api/**",route=>
  route.fulfill({status:404,contentType:"application/json",body:"{}"}));
 await page.route("**/api/health/live",route=>
  route.fulfill({status:200,contentType:"application/json",body:'{"status":"ok"}'}));
 await page.route("**/api/auth/telegram",route=>
  route.fulfill({status:200,contentType:"application/json",body:'{"user":{"firstName":"LUEMI","id":"qa"}}'}));
 await page.goto("http://127.0.0.1:5173/",{waitUntil:"domcontentloaded"});
 const intro=page.locator(".entry-state.afterglow-entry");
 const cover=intro.locator(".afterglow-cover");
 await intro.waitFor({state:"attached"});
 assert.deepEqual(await page.evaluate(()=>window.__earlyFullscreenProbe),{rootExists:false,called:true},
  "fullscreen is requested in the HTML head before the React app/root is mounted");
 assert.equal(await intro.evaluate(el=>el.classList.contains("hero-viewport-ready")),false,
  "the interactive welcome waits for final Telegram geometry");
 assert.equal(await cover.evaluate(el=>getComputedStyle(el).visibility),"hidden",
  "interactive cover is hidden while the temporary viewport is settling");
 await page.setViewportSize({width:412,height:915});
 assert.equal(await cover.evaluate(el=>getComputedStyle(el).visibility),"hidden",
  "resizing the temporary viewport must not reveal the cover early");
 await page.evaluate(()=>{
  window.Telegram.WebApp.isFullscreen=true;
  for(const handler of window.__tgListeners.fullscreenChanged??[])handler();
 });
 await cover.waitFor({state:"visible",timeout:4000});
 await cover.locator("img").evaluate(img=>img.decode());
 const result=await intro.evaluate(el=>({
  height:el.getBoundingClientRect().height,
  ready:el.classList.contains("hero-viewport-ready"),
  cover:el.querySelector(".afterglow-cover").getBoundingClientRect().height
 }));
 assert.ok(Math.abs(result.height-915)<=3,
  "first visible welcome must match the final fullscreen viewport height");
 assert.ok(result.ready&&result.cover>150,"the framed photo fills its intended grid area");
 assert.deepEqual(failures,[],"no uncaught errors during fullscreen handoff");
 console.log("LUEMI INTRO FULLSCREEN QA PASS "+JSON.stringify(result));
}finally{
 await page.close();await browser.close();
}
