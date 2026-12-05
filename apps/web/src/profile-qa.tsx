/** Developer-only Vite HTML entry. Not referenced by production index.html. */
import React,{lazy,Suspense,useCallback,useEffect,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import {QaProfiler} from "./discovery/qa-profiler";
import {DiscoveryApp} from "./discovery/DiscoveryApp";
import {authenticateBootstrap} from "./auth/session-adapter";
import {PhotoViewer} from "./discovery/PhotoViewer";
import {projectProfile,type ProfileMasterData,type ProfilePhoto} from "./discovery/ProfileModel";
import {viewerPhotoContext,resourceIdentity,type ViewerSource} from "./discovery/photo-viewer-state";
import {newDraft} from "./registration/model";
import "./styles.css";
// Match production token initialization in the standalone browser QA entry.
import "./ui/luemi-v5.css";
import "./ui/liquid-glass.css";
import "./ui/vivid-routes.css";
import "./design/afterglow.css";
import "./design/pulse-discovery.css";
import {installMoonstoneOptics} from "./ui/moonstone-optics";

const base=newDraft("ZHIIIRRO");
const draft={...base,trialConsent:true,day:"12",month:"5",year:"1998",gender:"man" as const,
 country:"Россия",city:"Краснодар",countryCode:"RU",placeId:"qa-krasnodar",
 goal:"communication" as const,audience:"women" as const,about:("Одна история — тысяча возможностей. "+("Кадр тестового описания и проверка независимого вертикального скролла. ").repeat(8)).slice(0,700),
 interests:["кино","спорт","фотография"],languages:["ru"]};
// Three distinct deterministic *local* fixture images. This developer-only
// entry is not the production index.html and does not change real user photos.
const qaSvg=(label:string,color:string)=>"data:image/svg+xml;charset=UTF-8,"+encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 960"><rect width="720" height="960" fill="${color}"/><circle cx="360" cy="385" r="155" fill="#ffffff" fill-opacity=".35"/><path d="M75 910 Q360 400 645 910" fill="#ffffff" fill-opacity=".26"/><text x="360" y="910" fill="#ffffff" font-size="42" font-family="Arial" text-anchor="middle">${label}</text></svg>`
);
const qaPhotos=[
  {id:"qa-photo-lilac",src:qaSvg("LUEMI QA 1","#8d74cb")},
  {id:"qa-photo-rose",src:qaSvg("LUEMI QA 2","#c471a0")},
  {id:"qa-photo-indigo",src:qaSvg("LUEMI QA 3","#5863a8")}
];

/** REM-03A only — isolated, deterministic PhotoViewer identity/media QA fixture.
 * Never included in the production entrypoint or persisted to IndexedDB. */
const fixturePhotos:ProfilePhoto[]=[
 {id:"qa-alpha",src:qaSvg("ALPHA","#ab85dd"),status:"published",addedAt:"2026-01-02T12:00:00Z"},
 {id:"qa-beta",src:qaSvg("BETA","#db779d"),status:"published",addedAt:"2026-02-03T12:00:00Z"},
 {id:"qa-gamma",src:qaSvg("GAMMA","#667ed8"),status:"published",addedAt:"2026-03-04T12:00:00Z"}
];
function MediaQA(){
 const [items,setItems]=useState<ProfilePhoto[]>(fixturePhotos);
 const [openId,setOpenId]=useState<string|null>(null);
 const [sourceMode,setSourceMode]=useState<"none"|"hero"|"grid"|"offscreen">("none");
 const sourceImage=useRef<HTMLImageElement|null>(null);
 const mediaBack=useRef<(()=>boolean)|null>(null);
 const [viewerSource,setViewerSource]=useState<ViewerSource|null>(null);
 const closed=useRef(0);
 const profile:ProfileMasterData={
  id:"qa-media-profile",source:"server",name:"QA Media",age:28,
  city:"Краснодар",country:"Россия",countryCode:"RU",goal:null,about:"",
  interests:[],languages:[],photos:items,verified:false,premium:false,
  registeredAt:null,updatedAt:null
 };
 const view=projectProfile(profile,"owner");
 const origin=view.photos.find(p=>p.id==="qa-alpha")??view.photos[0]??null;
 const openMedia=(id:string)=>{
  const photo=view.photos.find(p=>p.id===id);
  const image=sourceImage.current;
  const originSource:ViewerSource|null=photo&&image&&image.dataset.photoId===id&&sourceMode!=="none"?
   {photoId:id,contextId:viewerPhotoContext(view),resourceKey:resourceIdentity(photo),
    resolveElement:()=>sourceImage.current}:null;
  setViewerSource(originSource);setOpenId(id);
 };
 (window as Window&{__luemiQaMedia?:unknown}).__luemiQaMedia={
  open:openMedia,close:()=>setOpenId(null),
  setSource:(mode:"none"|"hero"|"grid"|"offscreen")=>setSourceMode(mode),
  back:()=>mediaBack.current?.()??false,
  stats:()=>({closeCommits:closed.current,photoCount:items.length,openId}),
  change:(operation:string)=>setItems(current=>{
   if(operation==="count-0")return [];
   if(operation==="count-1")return fixturePhotos.slice(0,1);
   if(operation==="count-2")return fixturePhotos.slice(0,2);
   if(operation==="count-6")return [
    ...fixturePhotos,
    {id:"qa-delta",src:qaSvg("DELTA","#4a93a3"),status:"published" as const,addedAt:"2026-04-05"},
    {id:"qa-epsilon",src:qaSvg("EPSILON","#ae8b42"),status:"published" as const,addedAt:"2026-05-06"},
    {id:"qa-zeta",src:qaSvg("ZETA","#7b65ad"),status:"published" as const,addedAt:"2026-06-07"}
   ];
   if(operation==="aspect-portrait"||operation==="aspect-landscape"||
    operation==="aspect-panorama"||operation==="aspect-tall"){
    const sizes:Record<string,[number,number]>={
     "aspect-portrait":[720,960],"aspect-landscape":[1600,650],
     "aspect-panorama":[3000,300],"aspect-tall":[480,1500]
    };
    const [w,h]=sizes[operation];
    const src="data:image/svg+xml;charset=UTF-8,"+encodeURIComponent(
     '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+
     '" viewBox="0 0 '+w+' '+h+'"><rect width="'+w+'" height="'+h+
     '" fill="#ad83d4"/><circle cx="'+(w/2)+'" cy="'+(h/2)+
     '" r="'+Math.min(w,h)/7+'" fill="white"/></svg>');
    return fixturePhotos.map(p=>p.id==="qa-alpha"?{...p,src,version:operation}:p);
   }
   if(operation==="reset")return [...fixturePhotos];
   if(operation==="reorder")return [...current].reverse();
   if(operation==="remove-current"){
    const visibleId=document.querySelector<HTMLImageElement>(".pm-viewer-image")?.dataset.photoId;
    return current.filter(p=>p.id!==visibleId);
   }
   if(operation==="remove-last")return current.slice(0,-1);
   if(operation==="remove-all")return [];
   if(operation==="revoke-beta")return current.map(p=>p.id==="qa-beta"?{...p,status:"hidden" as const}:p);
   if(operation==="replace-beta")return current.map(p=>p.id==="qa-beta"?
    {...p,src:qaSvg("BETA VERSION TWO","#2c9a7b"),version:"v2"}:p);
   if(operation==="cold-beta")return current.map(p=>p.id==="qa-beta"?
    {...p,src:"/qa-media-cold.png",version:"cold"}:p);
   if(operation==="broken-beta")return current.map(p=>p.id==="qa-beta"?
    {...p,src:"/qa-media-broken.png",fallback:qaSvg("BETA FALLBACK","#d9a456"),version:"broken"}:p);
   if(operation==="error-beta")return current.map(p=>p.id==="qa-beta"?
    {...p,src:"/qa-media-broken.png",fallback:undefined,version:"error"}:p);
   return current;
  })
 };
 return <>
  {sourceMode!=="none"&&origin&&<div className="pm-qa-photo-source"
    style={{position:"absolute",zIndex:9000,
     top:sourceMode==="offscreen"?"180vh":sourceMode==="grid"?"170px":"108px",
     left:sourceMode==="grid"?"22px":"14px",
     width:sourceMode==="grid"?"204px":"340px",
     height:sourceMode==="grid"?"272px":"192px",overflow:"hidden",borderRadius:"18px"}}>
    <img ref={sourceImage} data-photo-id={origin.id} src={origin.src}
     style={{width:"100%",height:"100%",display:"block",objectFit:"cover",
      objectPosition:sourceMode==="hero"?"22% 70%":"50% 50%"}} draggable={false}/>
  </div>}
  <button className="pm-qa-focus" type="button" style={{position:"absolute",top:8,left:10,zIndex:5}}>QA focus</button>
  {openId&&<PhotoViewer view={view} photos={view.photos} initialPhotoId={openId}
   contextId={viewerPhotoContext(view)} source={viewerSource}
   registerBack={handler=>{mediaBack.current=handler;}}
   onClose={()=>{closed.current++;setOpenId(null);}}/>}
 </>;
}
function VisualQA(){
 const [theme,setTheme]=useState<"light"|"dark">("light");
 const [unrelated,setUnrelated]=useState(0);
 const [v3Photos,setV3Photos]=useState(qaPhotos);
 const allV3Photos=[
  ...qaPhotos,{id:"qa-photo-4",src:qaSvg("LUEMI QA 4","#7c6b97")},
  {id:"qa-photo-5",src:qaSvg("LUEMI QA 5","#a7849e")},
  {id:"qa-photo-6",src:qaSvg("LUEMI QA 6","#6294a3")}
 ];
 if(new URLSearchParams(window.location.search).get("profileV3")==="1"){
  (window as Window&{__luemiQaV3?:unknown}).__luemiQaV3={
   setPhotoCount:(n:number)=>setV3Photos(allV3Photos.slice(0,Math.max(0,Math.min(6,n)))),
   photoIds:()=>v3Photos.map(p=>p.id)
  };
 }
 const toggleTheme=useCallback(()=>setTheme(value=>value==="light"?"dark":"light"),[]);
 (window as Window&{__luemiQaPerf?:unknown}).__luemiQaPerf={
  theme:toggleTheme,bump:()=>setUnrelated(v=>v+1),
  current:()=>({theme,unrelated}),
  clear:()=>{window.__luemiRem04aTrace=[];},
  summary:()=>window.__luemiRem04aTrace??[]
 };
 // Developer fixture: exercise the exact DiscoveryApp callback registered by
 // Telegram BackButton without requiring a production WebApp mock.
 const registerBack=useCallback((handler:()=>void)=>{
  (window as Window & {__luemiQaBack?:()=>void}).__luemiQaBack=handler;
 },[]);
 return <main className="luemi-shell" data-theme={theme} data-phase="form">
  <QaProfiler id="DiscoveryApp"><DiscoveryApp draft={draft} photos={v3Photos}
   onExit={()=>{}} registerBack={registerBack}/></QaProfiler>
  <MediaQA/>
 <span data-qa-unrelated={unrelated} hidden/>
 </main>;
}
// QA-only teardown hook. React owns unmount; tests can verify that app-owned
// listeners/RAF/media are released instead of merely navigating away.
let qaRoot:ReturnType<typeof createRoot>|null=null;
let cleanupOptics:(()=>void)|null=null;
const qaWindow=window as Window&{__luemiQaUnmount?:()=>void;__luemiQaRemount?:()=>void};
const ReactionsApplication=lazy(()=>import("./discovery/RealDiscoveryHome")
 .then(module=>({default:module.RealDiscoveryHome})));
const afterglowOwner=new URLSearchParams(location.search).get("afterglowOwner")==="1"?{
 name:"Марта",age:28,city:"Краснодар",countryCode:"RU",goal:"communication",
 about:"Собираю старые книги и новые впечатления.",
 interests:["кино","фотография"],
 photos:[901,902,903].map(id=>"/api/v3/discovery/photo/aaaaaaaa-aaaa-4aaa-8aaa-"+String(id).padStart(12,"0"))
}:undefined;
function ReactionsQA(){
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  void authenticateBootstrap("browser-qa",controller.signal).then(result=>{
   if(result&&!controller.signal.aborted)setReady(true);
  }).catch(()=>{});
  return()=>controller.abort();
 },[]);
 return ready?<main className="luemi-shell" data-theme="dark" data-phase="form">
  <Suspense fallback={null}>
   <ReactionsApplication draft={draft} publishedProfile={afterglowOwner} accountPanel={null} onEdit={()=>{}}/>
  </Suspense>
 </main>:null;
}
const mountFixture=()=>{
 if(qaRoot)return;
 cleanupOptics=installMoonstoneOptics(document);
 qaRoot=createRoot(document.getElementById("root")!);
 const reactions=new URLSearchParams(window.location.search).get("profileReactions")==="1";
 qaRoot.render(<React.StrictMode>{reactions?<ReactionsQA/>:<VisualQA/>}</React.StrictMode>);
};
qaWindow.__luemiQaUnmount=()=>{
 if(!qaRoot)return;
 qaRoot.unmount();qaRoot=null;
 cleanupOptics?.();cleanupOptics=null;
};
qaWindow.__luemiQaRemount=mountFixture;
mountFixture();
