import assert from "node:assert/strict";
import {mkdir,readFile} from "node:fs/promises";
import {chromium} from "playwright";

const output="qa-artifacts/pulse-ui";
const browser=await chromium.launch({headless:true,
 ...(process.env.LUEMI_CHROMIUM_PATH?{executablePath:process.env.LUEMI_CHROMIUM_PATH,args:["--no-sandbox"]}:{})});
const base=process.env.LUEMI_QA_BASE_URL||"http://127.0.0.1:5173";
const uuid=n=>"aaaaaaaa-aaaa-4aaa-8aaa-"+String(n).padStart(12,"0");
const fixture=[
 ["София","Краснодар","RU",null,"arpi",["кино","фотография"]],
 ["Вера","Краснодар","RU",null,"diana",["спорт","кино"]],
 ["Ева","Афипский","RU",17,"elina",["кино"]],
 ["Анна","Москва","RU",1340,"karina",["спорт"]],
 ["Лина","Прага","CZ",null,"milana",["путешествия"]]
];
const photos=new Map();
for(const shot of [1,2,3])photos.set(uuid(900+shot),"sara-"+shot+".webp");
const profiles=fixture.map(([name,city,countryCode,distanceKm,asset,interests],i)=>({
 id:uuid(i+10),name,city,countryCode,distanceKm,interests,age:26+i,about:"Люблю хорошие разговоры и длинные прогулки.",gender:"woman",goal:"communication",publishedAt:null,likedYouKind:null,languages:["ru"],
 photos:[1,2,3].map(shot=>{const id=uuid(100+i*10+shot);photos.set(id,asset+"-"+shot+".webp");return{id,url:"/api/v3/discovery/photo/"+id};})
}));
await mkdir(output,{recursive:true});
try{
 for(const [width,height] of [[393,852],[320,640]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1.75,
   userAgent:"Mozilla/5.0 (Linux; Android 16; SM-A556E) AppleWebKit/537.36 Chrome/145.0 Mobile Safari/537.36"});
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/api/**",async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path.startsWith("/api/v3/discovery/photo/")){
    const file=photos.get(path.split("/").at(-1));
    return file?route.fulfill({status:200,contentType:"image/webp",body:await readFile(new URL("../apps/api/src/qa-fixtures/photos/"+file,import.meta.url))}):route.fulfill({status:404});
   }
   if(path==="/api/v2/auth/telegram"||path==="/api/v2/auth/session")return route.fulfill({json:{user:{id:uuid(1),firstName:"QA"},csrfToken:"qa_token"}});
   if(path==="/api/v2/qa/fixtures-access")return route.fulfill({json:{allowed:false}});
   if(path==="/api/v3/discovery/feed")return route.fulfill({json:{status:"published_only",profiles,nextCursor:null,searchScope:"radius"}});
   if(path.startsWith("/api/v3/discovery/profile/"))return route.fulfill({json:{profile:profiles.find(p=>p.id===path.split("/").at(-1))}});
   if(path==="/api/v4/matches/incoming/count")return route.fulfill({json:{count:0}});
   if(path==="/api/v4/matches/incoming")return route.fulfill({json:{likes:[],premium:false,hiddenCount:0}});
   if(path==="/api/v4/matches/gallery")return route.fulfill({json:{outgoing:[],mutual:[]}});

   if(path==="/api/v4/chats")return route.fulfill({json:{conversations:[]}});
   return route.fulfill({json:{}});
  });
  await page.goto(base+"/profile-qa.html?profileReactions=1&luemiRoute=discover&afterglowOwner=1");
  const tabs=page.getByRole("tablist",{name:"Разделы знакомств"});
  await tabs.waitFor();
  const shot=async label=>{await page.waitForTimeout(330);await page.screenshot({path:output+"/"+label+"-"+width+".png",animations:"disabled"});};
  const bounds=async name=>{
   const label=await tabs.getByRole("tab",{name,exact:true}).boundingBox();
   assert.ok(label&&label.x>=0&&label.x+label.width<=width+1);
  };
  const visible=page.locator(".deck-active .moonstone-feed-card");
  await visible.locator(".moonstone-name").getByText("София, 26",{exact:true}).waitFor();

  const photo=visible.locator(".feed-carousel-photo.is-ready").first();
  await photo.waitFor({timeout:8000});
  assert.equal(await visible.getByRole("button",{name:"Пропустить"}).count(),1);
  for(const name of ["Лента","Для вас","Рядом"])await bounds(name);
  const cardPhoto=visible.locator(".moonstone-photo");
  const box=await cardPhoto.boundingBox();
  const rail=await visible.locator(".pulse-photo-rail").boundingBox();
  const actions=await visible.locator(".moonstone-actions-vivid").boundingBox();
  const navigation=await page.getByRole("navigation",{name:"Главная навигация LUEMI"}).boundingBox();
  assert.ok(box&&rail&&actions&&navigation);
  assert.ok(box.height/height>.53,"The portrait occupies most of the viewport");
  assert.ok(rail.y>box.y&&rail.y<box.y+25,"Photo progress is visible at the top");
  assert.ok(box.y+box.height<=actions.y+2&&actions.y+actions.height<=navigation.y+6,"Card, action controls and navigation do not overlap");
  await shot("feed");
  const y=box.y+box.height*.38;
  await page.mouse.move(box.x+box.width*.76,y);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.19,y,{steps:10});
  await page.mouse.up();
  await visible.locator('.pulse-photo-rail [aria-label="Фото 2 из 3"]').waitFor();
  await page.getByRole("button",{name:"Фильтры знакомств"}).click();
  await page.getByRole("dialog",{name:"Фильтры анкет"}).waitFor();
  await shot("filters");
  await page.getByRole("button",{name:"Закрыть фильтры"}).click();
  await page.getByRole("dialog",{name:"Фильтры анкет"}).waitFor({state:"hidden"});
  await visible.getByRole("button",{name:"Пропустить"}).click();
  await visible.locator(".moonstone-name").getByText("Вера, 27",{exact:true}).waitFor();
  await visible.getByRole("button",{name:"Отменить пропуск"}).click();
  await visible.locator(".moonstone-name").getByText("София, 26",{exact:true}).waitFor();
  await tabs.getByRole("tab",{name:"Для вас",exact:true}).click();
  const fy=page.getByRole("tabpanel",{name:"Для вас",exact:true});
  await fy.locator(".fy-real").waitFor();
  await fy.locator(".fy-tile-photo").first().waitFor();
  assert.ok(await fy.getByRole("button",{name:/^Открыть анкету София/}).count()>0);
  const tabRect=await tabs.boundingBox(),hero=await fy.locator(".afterglow-editorial-head").boundingBox();
  assert.ok(tabRect&&hero&&hero.y>=tabRect.y+tabRect.height-2,"recommendations must start below the tabs");
  await shot("for-you");
  await tabs.getByRole("tab",{name:"Рядом",exact:true}).click();
  const nb=page.getByRole("tabpanel",{name:"Рядом",exact:true});
  await nb.getByRole("heading",{name:"Рядом"}).waitFor();
  await shot("nearby");
  await nb.getByRole("button",{name:/Настройки географического поиска/}).click();
  await nb.getByRole("button",{name:"Мой город",exact:true}).click();
  await nb.getByRole("button",{name:/Открыть профиль София/}).waitFor();
  assert.equal(await nb.getByRole("button",{name:/Открыть профиль Ева/}).count(),0,"city-only scope must not include nearby towns");
  const nav=page.getByRole("navigation",{name:"Главная навигация LUEMI"});
  await nav.getByRole("button",{name:"Симпатии"}).click();
  await page.getByRole("heading",{name:"Симпатии",exact:true}).waitFor();
  await page.getByText("Пока нет входящих симпатий",{exact:true}).waitFor();
  await shot("likes");
  await nav.getByRole("button",{name:"Чаты"}).click();
  await page.getByRole("heading",{name:"Чаты",exact:true}).waitFor();
  await shot("chats");
  await nav.getByRole("button",{name:"Профиль"}).click();
  await page.getByRole("heading",{name:"Марта, 28"}).waitFor();
  await shot("profile");
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log("Pulse Chromium: photo geometry, filters, pass and undo, discovery tabs and navigation across two viewports PASS");
}finally{await browser.close();}
