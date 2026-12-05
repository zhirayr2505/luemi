import "./orchid-discovery.css";
import {lazy,Suspense,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import type {ReactNode} from "react";
import type {CSSProperties} from "react";
import {ChevronDown,CircleAlert,Heart,Images,MapPin,Sparkles,UserRound,RefreshCw,Flag as FlagIcon,ShieldBan} from "lucide-react";
import type {RegistrationDraft,SearchScope} from "../registration/model";
import type {DemoKind,DemoPerson} from "./model";
import {fromDemoPerson,type ProfileMasterData} from "./ProfileModel";
import {FeedCard} from "./FeedCard";
import {DemoFeedSandbox} from "./DemoFeedSandbox";
import {selectionHaptic} from "../ui/haptic";
import {useModalLayer} from "../ui/modal-layer";
import {preloadFeedImage,preloadUpcomingFeedPhotos} from "./feed-image-preload";
import {warmPublishedPagePhotos} from "../registration/recommendation-warmup";
import {MotionController,type MotionToken} from "../ui/motion-controller";
import {GestureArbiter,computedTranslation,fractionalTrack} from "../ui/gesture-arbiter";
import type {InputKind} from "../ui/gesture-arbiter";
import {createProfileMotionAuthority,PROFILE_MOTION_WRITER_TABLE} from "./profile-motion";
import type {HeaderMotion} from "./GlobalHeader";
import {RealForYou} from "./RealForYou";
import {RealNearby} from "./RealNearby";
import {useLiveLocation} from "./use-live-location";
import type {ObservedCity} from "./live-location-client";
import {GlobalHeader} from "./GlobalHeader";
import {RealFeedFilters,realFeedMatches,defaultRealFeedFilter,type RealFeedFilter} from "./RealFeedFilters";
import {ProfileMaster} from "./ProfileV3Gateway";
import {VisitorProfileRoute} from "./VisitorProfileRoute";
import {ProfileReactionNotices} from "./ProfileReactionNotices";
import {isProfileLike,profileReactionKey,useProfileReactionQueue} from "./use-profile-reaction-queue";
import {RealChats} from "../chats/RealChats";
import {createChatTransport} from "../chats/chat-transport";
import {demoGalleryReaction,LikesGallery} from "./LikesGallery";
import {LuemiAvatar,LuemiBottomNavigation,LuemiEmptyState} from "../ui/LuemiV5";
import {NavigationDiscover,NavigationLikes,NavigationChats,NavigationProfile} from "../ui/navigation-icons";
import {useNavigationCounts} from "./use-navigation-counts";
import {geoCsrf} from "../auth/session-adapter";
import {getPublishedFeed,getPublishedProfile,openNewMatch,likePublishedUser,blockPublishedUser,reportPublishedUser,updateDiscoverySearchScope,realMatchPilot,type PublishedFeedPage,type LikesGalleryEntry,type NewMatch} from "../registration/real-live-client";
import type {RealPublishedProfile,PublishedReportReason,OwnerPublicationStatus} from "../registration/real-live-client";
import "./discovery.css";
import "./real-discovery.css";
import "./deck-v3.css";
import "./moonstone-discovery.css";
// This route loads lazily: repair CSS must follow Moonstone, not only global main.css.
import "./real-discovery-layout-repair.css";
// Card Deck is the final feed paint layer; original gestures remain in FeedCard.
import "./card-deck-edition.css";
// Approved Vivid Matte photo atmosphere; loaded last for the approved card layout.
import "./photo-ambient-edition.css";
// Approved photo-backed expanded profile, rounded SVG flags and soft-interest palette.
import "./expanded-liquid-profile.css";
// Paint-only modal layer; original photo and gesture engine are unchanged.
import "./real-discovery-v10-modals.css";

const DemoChatSurface=lazy(()=>import("../chats/DemoChatSurface"));
const navigationItems=[
 {id:"discover",label:"Знакомства",icon:NavigationDiscover},
 {id:"likes",label:"Симпатии",icon:NavigationLikes,countLabel:"Входящие симпатии"},
 {id:"chats",label:"Чаты",icon:NavigationChats,countLabel:"Непрочитанные сообщения"},
 {id:"profile",label:"Профиль",icon:NavigationProfile}
] as const;
const tabs=[["feed","Лента",Images],["for-you","Для вас",Sparkles],["nearby","Рядом",MapPin]] as const;
type MainTab=typeof navigationItems[number]["id"];
type BrowseTab=typeof tabs[number][0];
const androidWebView=typeof navigator!=="undefined"&&/Android/i.test(navigator.userAgent);
const EMPTY_OWNER_PREVIEW:ReadonlyArray<{src:string}>=[];
type Gesture={id:number;kind:InputKind;x:number;y:number;started:number;tracking:boolean;index:number;
 width:number;serial:number;token:MotionToken|null;originTrack:number;originInk:number;
 lastX:number;native?:boolean};
type BrowseInput={pointerId:number;clientX:number;clientY:number;target:EventTarget|null;
 currentTarget:HTMLElement;cancelable:boolean;preventDefault:()=>void;
 isPrimary?:boolean;pointerType?:string;button?:number};

const photoId=(url:string,i:number)=>/([0-9a-f-]{36})$/i.exec(url)?.[1]??"owner-photo-"+i;
export function publishedToMaster(status:OwnerPublicationStatus["profile"],localPhotos:ReadonlyArray<{src:string}>=[]):ProfileMasterData|null{
 if(!status)return null;
 const localReady=localPhotos.length===status.photos.length&&localPhotos.every(photo=>photo.src);
 return {id:null,source:"server",name:status.name,age:status.age,city:status.city,
  country:"",countryCode:status.countryCode,goal:status.goal,about:status.about,
  interests:status.interests,languages:[],premium:false,verified:false,
  registeredAt:null,updatedAt:null,
  photos:status.photos.map((src,i)=>({id:photoId(src,i),src:localReady?localPhotos[i].src:src,status:"published" as const}))};
}
const visitorToMaster=(p:RealPublishedProfile):ProfileMasterData=>({
 id:p.id,source:"server",name:p.name,age:p.age,city:p.city,country:"",
 countryCode:p.countryCode,gender:p.gender,goal:p.goal,about:p.about,
 interests:[...p.interests],languages:[...p.languages],verified:false,premium:false,
 registeredAt:null,updatedAt:null,
 photos:p.photos.map(photo=>({id:photo.id,src:photo.url,status:"published" as const}))
});
const toCard=(p:RealPublishedProfile):DemoPerson=>({
 id:p.id,name:p.name,age:p.age,city:p.city,country:"",countryCode:p.countryCode,
 gender:p.gender,goal:p.goal as DemoPerson["goal"],about:p.about,
 interests:[...p.interests],languages:[...p.languages],
 photos:p.photos.map(photo=>({id:photo.id,src:photo.url})),likedYouKind:p.likedYouKind,
 distanceKm:p.distanceKm,publishedAt:p.publishedAt
});

function LiveDeck({active,tab,draft,initialFeed,onPerson,onMatched,saved,onSave,onEditLocation,onScrollTop,filters,onEditFilters,onTryDemo,qaAllowed,onEmptyFeed,onSearchScopeChange,hiddenIds,onHide,onFirstScreenReady,registerActionMenuBack}:{
 active:boolean;tab:BrowseTab;draft:RegistrationDraft;initialFeed?:PublishedFeedPage|null;
 onPerson:(p:RealPublishedProfile)=>void;onMatched:(person:RealPublishedProfile,matchId:string)=>void;
 saved:ReadonlySet<string>;onSave:(id:string)=>void;onEditLocation:()=>void;
 onScrollTop:(top:number)=>void;filters:RealFeedFilter;onEditFilters:()=>void;onTryDemo:()=>void;qaAllowed:boolean;
 onEmptyFeed:()=>void;
 onSearchScopeChange:(scope:SearchScope)=>void;
 hiddenIds:ReadonlySet<string>;onHide:(id:string)=>void;
 onFirstScreenReady?:()=>void;
 registerActionMenuBack?:(handler:(()=>void)|null)=>void;
}){
 const [rows,setRows]=useState<RealPublishedProfile[]>([]);
 const rowsRef=useRef(rows);rowsRef.current=rows;
 const autoEmptyPages=useRef(0);
 const [loading,setLoading]=useState(false),[error,setError]=useState("");
 const [firstLoadSettled,setFirstLoadSettled]=useState(false);
 const [scopeBusy,setScopeBusy]=useState(false);
 const [refresh,setRefresh]=useState(0),[cursor,setCursor]=useState<string|null>(null);
 const lastRefresh=useRef(-1);
 const [busy,setBusy]=useState(false),[moreBusy,setMoreBusy]=useState(false);
 const [autoLoadPaused,setAutoLoadPaused]=useState(false);
 const [message,setMessage]=useState("");
 const [menu,setMenu]=useState<RealPublishedProfile|null>(null);
 const [reporting,setReporting]=useState(false),[reason,setReason]=useState<PublishedReportReason>("spam");
 const actionMenuLayer=useRef<HTMLElement>(null);
 const closeActionMenu=()=>{if(!busy){setMenu(null);setReporting(false);}};
 useModalLayer(!!menu,actionMenuLayer,closeActionMenu);
 useEffect(()=>{
  if(!active||!menu)return;
  const close=()=>{if(!busy){setMenu(null);setReporting(false);}};
  registerActionMenuBack?.(close);
  return()=>registerActionMenuBack?.(null);
 },[active,menu,busy,registerActionMenuBack]);
 const [page,setPage]=useState(0);
 const [undoPage,setUndoPage]=useState<number|null>(null);
 const [leaving,setLeaving]=useState<string|null>(null);
 const [leavingKind,setLeavingKind]=useState<DemoKind|null>(null);
 const locked=useRef(false),pendingCommit=useRef<(()=>void)|null>(null);
 const transitionTimer=useRef<number|null>(null),requestPending=useRef(false);
 const abort=useRef<AbortController|null>(null);
 const mediaReleases=useRef<Array<()=>void>>([]);
 const deckRef=useRef<HTMLDivElement>(null);
 const [readyKeys,setReadyKeys]=useState<ReadonlySet<string>>(()=>new Set<string>());
 const readyKeysRef=useRef(new Set<string>());
 const waitingNext=useRef<{key:string;begin:()=>void;timer:number}|null>(null);
 const coverKey=(id:string,src:string)=>id+"::"+src;
 const markReady=useCallback((key:string)=>{
  readyKeysRef.current.add(key);
  setReadyKeys(keys=>{if(keys.has(key))return keys;
   const next=new Set(keys);next.add(key);return next;});
  const waiting=waitingNext.current;
  if(waiting?.key===key){
   waitingNext.current=null;window.clearTimeout(waiting.timer);
   waiting.begin();
  }
 },[]);
 useEffect(()=>()=>{abort.current?.abort();
  if(waitingNext.current!==null){window.clearTimeout(waitingNext.current.timer);waitingNext.current=null;}
  for(const release of mediaReleases.current)release();
  mediaReleases.current=[];},[]);
 const finishDeck=()=>{
  const commit=pendingCommit.current;if(!commit)return;
  pendingCommit.current=null;
  if(transitionTimer.current!==null)window.clearTimeout(transitionTimer.current);
  transitionTimer.current=null;
  // The animation event is only an optimization. Always release the deck,
  // including when navigation, callback code or WebView interrupts it.
  try{commit();}
  finally{setLeaving(null);setLeavingKind(null);locked.current=false;requestPending.current=false;setBusy(false);}
 };
 const leaveCard=(kind:DemoKind,commit:()=>void,currentId:string)=>{
  if(locked.current)return;
  locked.current=true;
  selectionHaptic();
  const begin=()=>{
   pendingCommit.current=commit;
   setLeaving(currentId);setLeavingKind(kind);
   if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)finishDeck();
   else transitionTimer.current=window.setTimeout(finishDeck,570);
  };
  // A real, mounted next card waits underneath the current one. Hold the
  // outgoing card on screen until its successor has decoded its cover.
  // A bounded fallback prevents a broken image/network from locking actions.
  const next=cardRows[page+1];
  const source=next?.photos[0]?.src;
  if(!next||!source){begin();return;}
  const key=coverKey(next.id,source);
  if(readyKeysRef.current.has(key)){begin();return;}
  void preloadFeedImage(source);
  const waiting={key,begin,timer:0};
  waiting.timer=window.setTimeout(()=>{
   if(waitingNext.current!==waiting)return;
   waitingNext.current=null;begin();
  },2400);
  waitingNext.current=waiting;
 };
 useEffect(()=>()=>{if(transitionTimer.current!==null)window.clearTimeout(transitionTimer.current);
  transitionTimer.current=null;pendingCommit.current=null;locked.current=false;requestPending.current=false;},[]);
 // Recovery after Telegram backgrounds or resumes the page.
 useEffect(()=>{
  const recover=()=>{if(pendingCommit.current)finishDeck();};
  const onVisibility=()=>{if(document.visibilityState==="visible")recover();};
  window.addEventListener("focus",recover);document.addEventListener("visibilitychange",onVisibility);
  return()=>{window.removeEventListener("focus",recover);document.removeEventListener("visibilitychange",onVisibility);};
 });
 useEffect(()=>{
  if(!active||lastRefresh.current===refresh)return;
  lastRefresh.current=refresh;
  const controller=new AbortController();abort.current?.abort();abort.current=controller;
  // Aborted browser requests and stuck image decoding must settle visibly.
  const timeout=window.setTimeout(()=>{
   if(controller.signal.aborted)return;
   controller.abort();
   setLoading(false);setFirstLoadSettled(true);
   setError("Анкеты загружаются слишком долго. Попробуй обновить.");
  },15000);
  let complete=false;
  setLoading(true);setFirstLoadSettled(false);setError("");setMessage("");
  if(initialFeed&&refresh===0){
   // First paint already has the actual signed server recommendations and
   // the first decoded image blobs from the publication handoff.
   if(initialFeed.searchScope&&initialFeed.searchScope!==draft.searchScope)
    onSearchScopeChange(initialFeed.searchScope);
   setRows(initialFeed.profiles);setCursor(initialFeed.nextCursor);
   window.clearTimeout(timeout);
   setPage(0);setLoading(false);setFirstLoadSettled(true);complete=true;
   if(tab==="feed"&&initialFeed.profiles.length===0)onEmptyFeed();
   return()=>controller.abort();
  }
  void getPublishedFeed(controller.signal).then(async result=>{
   if(controller.signal.aborted)return;
   // Decode signed covers in the background before presenting the first card.
   let warmed:Awaited<ReturnType<typeof warmPublishedPagePhotos>>|null=null;
   try{warmed=await warmPublishedPagePhotos(result,controller.signal);}catch{
    if(controller.signal.aborted)return;
   }
   if(controller.signal.aborted){warmed?.release();return;}
   if(warmed)mediaReleases.current.push(warmed.release);
   const prepared=warmed?.page??result;
   if(prepared.searchScope&&prepared.searchScope!==draft.searchScope)
    onSearchScopeChange(prepared.searchScope);
   window.clearTimeout(timeout);
   setRows(prepared.profiles);setCursor(prepared.nextCursor);setPage(0);setLoading(false);setFirstLoadSettled(true);complete=true;
   if(tab==="feed"&&prepared.profiles.length===0)onEmptyFeed();
  }).catch(()=>{if(!controller.signal.aborted){
   window.clearTimeout(timeout);
   setLoading(false);setFirstLoadSettled(true);setError("Не удалось загрузить анкеты.");complete=true;
  }});
  return ()=>{window.clearTimeout(timeout);
   if(!complete&&lastRefresh.current===refresh)lastRefresh.current=-1;controller.abort();};
 },[active,refresh,initialFeed,draft.searchScope,onSearchScopeChange,onEmptyFeed,tab]);
 // Each tab now owns its approved presentation. Only Feed renders a full-screen deck;
 // For You and Nearby sort/filter the complete real server page themselves.
 const matchedRows=useMemo(()=>rows.filter(p=>!hiddenIds.has(p.id)),[rows,hiddenIds]);
 // Keep approved For You / Nearby collections untouched.
 const visibleRows=useMemo(()=>tab==="feed"?
  matchedRows.filter(p=>realFeedMatches(p,filters,draft.interests)).slice().sort((a,b)=>{
   if(filters.order==="new")return Date.parse(b.publishedAt??"")-Date.parse(a.publishedAt??"");
   if(filters.order==="nearby")return (a.distanceKm??Number.POSITIVE_INFINITY)-(b.distanceKm??Number.POSITIVE_INFINITY);
   return 0;
  }):matchedRows,
  [tab,matchedRows,filters,draft.interests]);
 // Stable display models prevent unrelated likes/save state from rebuilding
 // the photo arrays and resetting queued carousel props during animation.
 const cardRows=useMemo(()=>visibleRows.map(toCard),[visibleRows]);
 const current=visibleRows[page];
 useEffect(()=>{
  // Empty and retryable error states can reveal without any photo.
  if(active&&tab==="feed"&&firstLoadSettled&&!loading&&(!current||!!error))
   onFirstScreenReady?.();
 },[active,tab,firstLoadSettled,loading,current,error,onFirstScreenReady]);
 useEffect(()=>{setPage(0);setUndoPage(null);autoEmptyPages.current=0;setAutoLoadPaused(false);},[filters]);
 const expandWorld=async()=>{
  if(scopeBusy)return;
  setScopeBusy(true);setMessage("");
  try{
   await updateDiscoverySearchScope("world");
   onSearchScopeChange("world"); // remount every feed tab with a fresh server cursor
  }catch{setMessage("Не удалось расширить поиск. Повтори попытку.");setScopeBusy(false);}
 };
 const more=useCallback(async()=>{
  if(!cursor||moreBusy||busy)return;
  const controller=new AbortController();abort.current?.abort();abort.current=controller;
  setMoreBusy(true);
  try{
   const response=await getPublishedFeed(controller.signal,cursor);
   if(controller.signal.aborted)return;
   // Admit server profiles immediately. Photo decoding is speculative and
   // must never hold the deck when a single image request stalls on WebView.
   const known=new Set(rowsRef.current.map(person=>person.id));
   const additions=response.profiles.filter(person=>!known.has(person.id));
   const foundVisible=additions.some(person=>
    !hiddenIds.has(person.id)&&realFeedMatches(person,filters,draft.interests));
   autoEmptyPages.current=foundVisible?0:autoEmptyPages.current+1;
   setRows(existing=>{
    const ids=new Set(existing.map(person=>person.id));
    return [...existing,...additions.filter(person=>!ids.has(person.id))];
   });
   setCursor(response.nextCursor===cursor?null:response.nextCursor);
   setAutoLoadPaused(false);
  }catch{
   if(!controller.signal.aborted){
    setMessage("Не удалось загрузить следующие анкеты.");
    setAutoLoadPaused(true);
   }
  }finally{if(abort.current===controller)setMoreBusy(false);}
 },[cursor,moreBusy,busy,hiddenIds,filters,draft.interests]);
 // Decode covers and the first gallery images of the current and next five
 // profiles while the user is still looking at the current member.
 useEffect(()=>{
  if(!active||tab!=="feed")return;
  const controller=new AbortController();
  void preloadUpcomingFeedPhotos(cardRows.slice(page,page+6),controller.signal);
  return()=>controller.abort();
 },[active,tab,page,cardRows]);
 // Keep the deck alive across short filtered pages. If the current page has
 // no card left (including after the fifth/last visible profile), keep walking
 // the server cursor until a matching published profile arrives or the feed
 // is genuinely exhausted. A zero-result filtered page is not an end state.
 useEffect(()=>{
  const canScanEmptyPages=visibleRows.length>0||autoEmptyPages.current<3;
  if(active&&tab==="feed"&&!loading&&!error&&!autoLoadPaused&&canScanEmptyPages&&
    cursor&&!moreBusy&&!busy&&
    (visibleRows.length===0||page>=Math.max(0,visibleRows.length-5))){
   void more();
  }
 },[active,tab,loading,error,autoLoadPaused,cursor,moreBusy,busy,page,visibleRows.length,more]);
 const act=async(kind:DemoKind|"undo")=>{
  if(locked.current||requestPending.current||busy)return;
  if(kind==="save"){
   if(current){onSave(current.id);setMessage(saved.has(current.id)?"Убрано из закладок":"Добавлено в закладки этой сессии");selectionHaptic();}
   return;
  }
  if(kind==="undo"){
   if(undoPage!==null){setPage(undoPage);setUndoPage(null);setMessage("Пропуск отменён");selectionHaptic();}
   return;
  }
  if(!current)return;
  if(kind==="pass"){
   const from=page;
   leaveCard(kind,()=>{setPage(from+1);setUndoPage(from);setMessage("Анкета пропущена");},current.id);
   return;
  }
  requestPending.current=true;setBusy(true);setMessage("");
  try{
   const result=await likePublishedUser(current.id,kind==="special"?"super":"ordinary");
   const targetId=current.id;
   leaveCard(kind,()=>{
    onHide(targetId);setUndoPage(null);
    setMessage(result.matched?"Взаимная симпатия!":kind==="special"?`Особенная симпатия отправлена · осталось ${result.superlikes.total}`:"Симпатия отправлена");
    if(result.matched&&result.matchId)onMatched(current,result.matchId);
   },targetId);
  }catch(error){
   const reason=error instanceof Error?error.message:"";
   setMessage(reason==="superlikes_empty"?"Особенные симпатии закончились. Попробуй позже.":
    reason==="daily_like_limit"?"Дневной лимит симпатий закончился.":
    "Не удалось поставить симпатию. Повтори попытку.");
  }finally{
   requestPending.current=false;
   // Successful actions stay guarded until the card commits.
   // An API failure always unlocks immediately.
   if(!locked.current)setBusy(false);
  }
 };
 const block=async()=>{
  if(!menu||busy)return;
  setBusy(true);
  try{await blockPublishedUser(menu.id);onHide(menu.id);setUndoPage(null);setMessage("Анкета заблокирована.");setMenu(null);}
  catch{setMessage("Не удалось заблокировать анкету.");}
  finally{setBusy(false);}
 };
 const report=async()=>{
  if(!menu||busy)return;
  setBusy(true);
  try{await reportPublishedUser(menu.id,reason);setMenu(null);setReporting(false);setMessage("Жалоба отправлена.");}
  catch{setMessage("Не удалось отправить жалобу.");}
  finally{setBusy(false);}
 };
 if(tab!=="feed")return <div className="real-discovery-deck real-discovery-collections">
  {message&&<div className="real-discovery-notice" role="status">{message}</div>}
  {loading?<div className="real-discovery-collection-loading" role="status" aria-label="Загружаем подборки">
   <div className="real-discovery-collection-skeleton-title"/>
   <div className="real-discovery-collection-skeleton-card"/>
   <div className="real-discovery-collection-skeleton-row"/>
  </div>:
   error?<LuemiEmptyState icon={CircleAlert} title="Анкеты не загрузились" description={error}>
    <button type="button" className="discovery-glass-button" onClick={()=>setRefresh(n=>n+1)}>Повторить</button></LuemiEmptyState>:
   tab==="for-you"?
    <RealForYou draft={draft} people={matchedRows} onPerson={onPerson} saved={saved} onSave={onSave}
     onScrollTop={onScrollTop} onMore={()=>{void more();}} hasMore={!!cursor} moreBusy={moreBusy}/>:
    <RealNearby draft={draft} people={matchedRows} onPerson={onPerson} saved={saved} onSave={onSave}
     onScrollTop={onScrollTop} onMore={()=>{void more();}} hasMore={!!cursor} moreBusy={moreBusy} onEditLocation={onEditLocation} onExpandWorld={()=>{void expandWorld();}} scopeBusy={scopeBusy}/>}
 </div>;
 return <div className="real-discovery-deck">
  {message&&<div className="real-discovery-notice" role="status">{message}</div>}
  {loading?<div className="real-discovery-feed-loading" role="status" aria-label="Загружаем анкеты">
   <div className="real-discovery-feed-skeleton">
    <div className="real-discovery-feed-skeleton-avatar"/>
    <div className="real-discovery-feed-skeleton-content"><i/><i/><span/></div>
   </div>
  </div>:
   error?<LuemiEmptyState icon={CircleAlert} title="Анкеты не загрузились" description={error}>
    <button type="button" className="discovery-glass-button" onClick={()=>setRefresh(n=>n+1)}>Повторить</button></LuemiEmptyState>:
   <div className={"discovery-deck-stage"+(current?" has-profiles":"")} ref={deckRef}>{current?
    visibleRows.slice(page,page+2).map((person,offset)=>{
     const queued=offset===1;
     const key=coverKey(person.id,cardRows[page+offset]?.photos[0]?.src??"");
     const isReady=readyKeys.has(key);
     const state=queued?" deck-queued"+(isReady?" deck-photo-ready":" deck-photo-pending"):
      (leaving===person.id?" deck-leaving deck-leaving-"+leavingKind:" deck-active");
     return <div key={person.id} className={"discovery-deck-layer"+state}
      aria-hidden={queued} inert={queued}
      onAnimationEnd={event=>{
       if(queued||!leaving||event.target!==event.currentTarget)return;
       if(["luemi-deck-exit-left","luemi-deck-exit-right","luemi-deck-exit-top"].includes(event.animationName))
        finishDeck();
      }}>
      <FeedCard person={cardRows[page+offset]} real viewerInterestIds={draft.interests} saved={saved.has(person.id)}
       preview={queued} canUndo={!queued&&undoPage!==null} active={!queued&&active}
       busy={queued||busy||!!leaving||locked.current}
       onAction={queued?()=>{}:kind=>{void act(kind);}}
       onOpenProfile={queued?()=>{}:()=>onPerson(person)}
       onInterests={queued?()=>{}:()=>onPerson(person)}
       onMore={queued?undefined:()=>{setMenu(person);setReporting(false);}}
       onCoverReady={()=>{markReady(key);if(!queued&&active)onFirstScreenReady?.();}}/>
     </div>;
    }):
    <div className="discovery-deck-layer deck-active"><LuemiEmptyState className="real-discovery-empty" icon={Heart}
     title="Пока нет анкет" description="Когда появятся новые люди, ты увидишь их здесь.">
      <img className="orchid-feed-empty-art" src="/assets/brand/orchid-discovery-empty.svg" alt="" aria-hidden="true" width="118" height="73"/>
      <button type="button" className="discovery-glass-button" onClick={onEditFilters}>Изменить фильтры</button>
      {qaAllowed&&<button type="button" className="discovery-glass-button" onClick={onTryDemo}>Посмотреть тестовые карточки</button>}
     {draft.searchScope==="city"&&!cursor&&<>
      <p>Анкеты в твоём городе закончились. Можно расширить поиск на весь мир — сначала покажем людей поблизости.</p>
      <button type="button" className="discovery-glass-button" disabled={scopeBusy}
       onClick={()=>{void expandWorld();}}>{scopeBusy?"Расширяем поиск…":"Искать по всему миру"}</button>
     </>}
     {undoPage!==null&&<button type="button" className="discovery-glass-button" onClick={()=>{void act("undo");}}>
      Отменить пропуск</button>}
     {cursor&&<button type="button" className="discovery-glass-button" disabled={moreBusy} onClick={()=>{autoEmptyPages.current=0;setAutoLoadPaused(false);void more();}}>
      {moreBusy?"Загружаем…":"Посмотреть дальше"}</button>}
     <button type="button" className="discovery-glass-button" onClick={()=>setRefresh(n=>n+1)}>
      <RefreshCw size={16}/> Обновить</button></LuemiEmptyState></div>}
   </div>}
  {!!current&&cursor&&page>=visibleRows.length-1&&<button type="button"
   className="real-discovery-more" disabled={moreBusy} onClick={()=>{autoEmptyPages.current=0;setAutoLoadPaused(false);void more();}}>
   {moreBusy?"Загружаем…":"Загрузить ещё анкеты"}</button>}
  {menu&&<div className="discovery-modal-backdrop real-discovery-modal" onClick={closeActionMenu}>
   <section ref={actionMenuLayer} tabIndex={-1} className="real-discovery-modal-sheet" role="dialog" aria-modal="true"
    aria-label={reporting?"Пожаловаться на анкету":"Действия с анкетой"} onClick={event=>event.stopPropagation()}>
    <h2>{reporting?"Пожаловаться":"Действия с анкетой"}</h2>
    {!reporting?<><p>{menu.name}, {menu.age}</p>
      <button type="button" disabled={busy} onClick={()=>{onSave(menu.id);setMenu(null);}}>
       {saved.has(menu.id)?"Убрать из закладок":"Сохранить анкету (на эту сессию)"}</button>
      <button type="button" className="real-discovery-action-danger" disabled={busy} onClick={()=>{void block();}}><ShieldBan size={19}/> Заблокировать</button>
      <button type="button" disabled={busy} onClick={()=>setReporting(true)}><FlagIcon size={19}/> Пожаловаться</button>
    </>:<><label>Причина жалобы
      <select value={reason} onChange={e=>setReason(e.target.value as PublishedReportReason)} disabled={busy}>
       <option value="spam">Спам или реклама</option><option value="harassment">Угрозы или преследование</option>
       <option value="impersonation">Чужая анкета</option><option value="unsafe_media">Неприемлемое фото</option>
       <option value="nonconsensual_photo">Фото без согласия</option>
       <option value="minor_suspected">Возможно, нет 18 лет</option>
      </select></label>
      <button type="button" disabled={busy} onClick={()=>{void report();}}>Отправить жалобу</button></>}
    <button type="button" className="real-discovery-modal-cancel" disabled={busy} onClick={closeActionMenu}>Отмена</button>
   </section>
  </div>}
 </div>;
}

export function RealDiscoveryHome({draft,publishedProfile,ownerPhotoPreview=EMPTY_OWNER_PREVIEW,initialFeed,accountPanel,onEdit,onReveal,onCityChanged,onFirstScreenReady,registerBack}:{
 draft:RegistrationDraft;
 publishedProfile:OwnerPublicationStatus["profile"]|undefined;initialFeed?:PublishedFeedPage|null;
 ownerPhotoPreview?:ReadonlyArray<{src:string}>;
 accountPanel:ReactNode;onEdit:()=>void;onReveal?:()=>void;
 onCityChanged?:(place:ObservedCity)=>void;
 onFirstScreenReady?:()=>void;
 registerBack?:(handler:(()=>void)|null)=>void;
}){
 const [mainTab,setMainTab]=useState<MainTab>(()=>{
  const route=new URLSearchParams(typeof window==="undefined"?"":window.location.search).get("luemiRoute")??
   window.Telegram?.WebApp?.initDataUnsafe?.start_param;
  return route==="likes"||route==="chats"?route:"discover";
 });
 const [browse,setBrowse]=useState<BrowseTab>("feed");
 // Never authorize QA by URL parameters or unverified browser metadata.
 const autoDemoShown=useRef(false);
 const [qaAllowed,setQaAllowed]=useState(false);
 const [demoMode,setDemoMode]=useState(false);
 useEffect(()=>{
  const csrf=geoCsrf();
  if(!csrf||!window.Telegram?.WebApp?.initData||import.meta.env.VITE_LUEMI_REAL_CHATS!=="1")return;
  const controller=new AbortController();
  const transport=createChatTransport(csrf);
  const heartbeat=()=>{
   if(document.visibilityState==="visible")void transport.presence(controller.signal).catch(()=>{});
  };
  heartbeat();
  const timer=window.setInterval(heartbeat,18000);
  document.addEventListener("visibilitychange",heartbeat);
  return()=>{controller.abort();window.clearInterval(timer);document.removeEventListener("visibilitychange",heartbeat);};
 },[]);
 useEffect(()=>{
  const csrf=geoCsrf();if(!csrf)return;
  const controller=new AbortController();
  void fetch("/api/v2/qa/fixtures-access",{credentials:"same-origin",cache:"no-store",
   headers:{"x-luemi-csrf":csrf},signal:controller.signal}).then(async response=>
   response.ok?await response.json() as {allowed?:boolean}:null).then(result=>{
    if(!controller.signal.aborted)setQaAllowed(result?.allowed===true);
   }).catch(()=>{if(!controller.signal.aborted)setQaAllowed(false);});
  return()=>controller.abort();
 },[]);
 useEffect(()=>{
  if(!qaAllowed)return;
  const params=new URLSearchParams(window.location.search);
  const start=window.Telegram?.WebApp?.initDataUnsafe?.start_param??params.get("tgWebAppStartParam");
  if(params.get("luemiDemo")==="1"||start==="demo"||initialFeed?.profiles.length===0){
   autoDemoShown.current=initialFeed?.profiles.length===0;
   setDemoMode(true);
  }
 },[qaAllowed,initialFeed]);
 // A link to chats/likes or a demo should not wait for a hidden feed cover.
 useEffect(()=>{
  if(mainTab==="discover"&&!demoMode)return;
  const frame=window.requestAnimationFrame(()=>onFirstScreenReady?.());
  return()=>window.cancelAnimationFrame(frame);
 },[mainTab,demoMode,onFirstScreenReady]);

 const offerDemoOnEmpty=useCallback(()=>{
  if(!qaAllowed||autoDemoShown.current)return;
  autoDemoShown.current=true;setDemoMode(true);
 },[qaAllowed]);
 const [scopeOverride,setScopeOverride]=useState<SearchScope|null>(null);
 const [confirmedCity,setConfirmedCity]=useState<ObservedCity|null>(null);
 const [cityEpoch,setCityEpoch]=useState(0);
 const publicCity=confirmedCity??(publishedProfile?{
  id:"",city:publishedProfile.city,country:"",
  countryCode:publishedProfile.countryCode
 }:null);
 const feedDraft={...draft,
  ...(publicCity?{city:publicCity.city,countryCode:publicCity.countryCode,
   ...(confirmedCity?{country:confirmedCity.country,placeId:confirmedCity.id}:{})}:{}),
  ...(scopeOverride?{searchScope:scopeOverride}:{})};
 const onLocationCityConfirmed=useCallback((place:ObservedCity)=>{
  setConfirmedCity(place);setCityEpoch(value=>value+1);
  onCityChanged?.(place);
 },[onCityChanged]);
 const liveLocation=useLiveLocation(
  {city:feedDraft.city,countryCode:feedDraft.countryCode,placeId:feedDraft.placeId},
  onLocationCityConfirmed);
 const [filters,setFilters]=useState<RealFeedFilter>(defaultRealFeedFilter);
 const [filterOpen,setFilterOpen]=useState(false);
 const [person,setPerson]=useState<RealPublishedProfile|null>(null);
 // Fictional demo data is projected only to the same real visitor UI route.
 // No server ID, matching or liking capabilities are granted to this state.
 const [demoVisitor,setDemoVisitor]=useState<DemoPerson|null>(null);
 const [demoLikesProfile,setDemoLikesProfile]=useState(false);
 const [matched,setMatched]=useState<{person:RealPublishedProfile;matchId:string}|null>(null);
 const openPersonById=useCallback((id:string)=>{
  const controller=new AbortController();
  void getPublishedProfile(id,controller.signal).then(setPerson).catch(()=>{/* Likes screen keeps its retry state. */});
 },[]);
 const [accountOpen,setAccountOpen]=useState(false);
 const accountDialogRef=useRef<HTMLElement>(null);
 const matchDialogRef=useRef<HTMLDivElement>(null);
 useModalLayer(accountOpen,accountDialogRef,()=>setAccountOpen(false));
 useModalLayer(!!matched,matchDialogRef,()=>setMatched(null));
 const [chatThreadOpen,setChatThreadOpen]=useState(false);
 const [demoChatOpen,setDemoChatOpen]=useState(false);
 const closeDemoChat=useCallback(()=>setDemoChatOpen(false),[]);
 const [initialThread,setInitialThread]=useState<(NewMatch&{conversationId:string})|undefined>();
 const onThreadChange=useCallback((open:boolean)=>{
  setChatThreadOpen(open);
  if(!open)setInitialThread(undefined);
 },[]);
 // Session-only bookmarks: the API has no durable saved-profiles endpoint yet.
 const [savedIds,setSavedIds]=useState<ReadonlySet<string>>(()=>new Set<string>());
 const [hiddenIds,setHiddenIds]=useState<ReadonlySet<string>>(()=>new Set<string>());
 const onHide=useCallback((id:string)=>setHiddenIds(existing=>new Set([...existing,id])),[]);
 const profileReactions=useProfileReactionQueue(onHide);
 const confirmedLikesRevision=[...profileReactions.actions.values()].filter(action=>action.phase==="sent"&&!action.target.demo).length;
 const {likes, chats, setChats}=useNavigationCounts(mainTab,confirmedLikesRevision);
 const demoReaction=demoVisitor?profileReactions.actions.get(profileReactionKey({id:demoVisitor.id,demo:true})):undefined;
 const demoInitial=demoVisitor&&demoLikesProfile?demoGalleryReaction(demoVisitor.id):null;
 const demoOutgoing=demoReaction?.phase==="sent"&&isProfileLike(demoReaction.receipt.kind)?demoReaction.receipt.kind:null;
 const openGalleryChat=async(match:LikesGalleryEntry)=>{
  if(!match.matchId)return;
  const conversationId=match.conversationId??await openNewMatch(match.matchId);
  setInitialThread({id:match.matchId,conversationId,peerId:match.id,peerProfileId:match.id,
   peerName:match.name,peerPhotoUrl:match.photos[0]??null,createdAt:match.createdAt,interests:[],seen:true});
  setChatThreadOpen(true);setMainTab("chats");
 };
 const reactionNotices=<ProfileReactionNotices notices={profileReactions.notices} undo={profileReactions.undo} overProfile/>;
 const onSave=(id:string)=>setSavedIds(previous=>{
  const next=new Set(previous);if(next.has(id))next.delete(id);else next.add(id);return next;
 });
 const index=tabs.findIndex(t=>t[0]===browse);
 const pages=useRef<HTMLDivElement>(null),topTabsSurface=useRef<HTMLDivElement>(null);
 const pageTrack=useRef<HTMLDivElement>(null),underline=useRef<HTMLSpanElement>(null);
 const pagerSettleTimer=useRef<number|null>(null);
 const motionAuthority=useRef(createProfileMotionAuthority());
 const inputOwnership=useRef(new GestureArbiter());
 const gesture=useRef<Gesture|null>(null);
 const suspendBrowse=useRef<()=>void>(()=>{});
 const clickBlockUntil=useRef(0);
 const browseMotion=useRef(new MotionController("browse",{
  frame:cb=>requestAnimationFrame(cb),cancelFrame:id=>cancelAnimationFrame(id)
 }));
 const browseSettle=useRef<{token:MotionToken;target:number}|null>(null);
 const browsePosition=useRef(0);
 const ensureBrowseMotion=()=>{
  if(browseMotion.current.snapshot().disposed)
   browseMotion.current=new MotionController("browse",{
    frame:cb=>requestAnimationFrame(cb),cancelFrame:id=>cancelAnimationFrame(id)
   },browsePosition.current);
  return browseMotion.current;
 };
 const header=useRef<HeaderMotion>(null);
 const scrollPositions=useRef({"for-you":0,nearby:0});
 const visitorBackRef=useRef<(()=>boolean)|null>(null),profileBackRef=useRef<(()=>boolean)|null>(null);
 const chatBackRef=useRef<(()=>void)|null>(null);
 const [feedActionOpen,setFeedActionOpen]=useState(false);
 const feedActionBackRef=useRef<(()=>void)|null>(null);
 const registerFeedActionBack=useCallback((handler:(()=>void)|null)=>{
  feedActionBackRef.current=handler;setFeedActionOpen(!!handler);
 },[]);
 const registerVisitorBack=useCallback((fn:(()=>boolean)|null)=>{visitorBackRef.current=fn;},[]);
 const registerProfileBack=useCallback((fn:(()=>boolean)|null)=>{profileBackRef.current=fn;},[]);
 const registerChatBack=useCallback((fn:(()=>void)|null)=>{chatBackRef.current=fn;},[]);
 const onScrollTop=useCallback((tab:BrowseTab,top:number)=>{
  if(tab==="feed")return;
  scrollPositions.current[tab]=top;
  if(mainTab==="discover"&&browse===tab&&!person&&!demoVisitor)header.current?.setScrollTop(top);
 },[mainTab,browse,person,demoVisitor]);
 useLayoutEffect(()=>{
  if(mainTab==="profile"||person||demoVisitor)return;
  header.current?.reset();
  if(mainTab==="discover"&&browse!=="feed")header.current?.setScrollTop(scrollPositions.current[browse]);
 },[mainTab,browse,person,demoVisitor]);
 const owner=useMemo(()=>publishedToMaster(confirmedCity&&publishedProfile?
  {...publishedProfile,city:confirmedCity.city,countryCode:confirmedCity.countryCode}:publishedProfile,
  ownerPhotoPreview),[confirmedCity,publishedProfile,ownerPhotoPreview]);
 const selectTab=(index:number)=>{
  const bounded=Math.max(0,Math.min(tabs.length-1,index));
  if(tabs[bounded][0]===browse)return;
  setBrowse(tabs[bounded][0]);
  selectionHaptic();
 };
 // One fractional coordinate drives the browse track and its underline.
 const paintBrowse=(trackX:number,inkX:number)=>{
  motionAuthority.current.run("browse",PROFILE_MOTION_WRITER_TABLE.browse,()=>{
   pageTrack.current?.style.setProperty("--luemi-tab-offset","0px");
   pageTrack.current?.style.setProperty("--luemi-drag",trackX+"px");
   underline.current?.style.setProperty("--luemi-tab-offset","0px");
   underline.current?.style.setProperty("--luemi-underline-drag",inkX+"px");
  });
 };
 const frozenBrowse=()=>{
  ensureBrowseMotion();
  const width=pages.current?.clientWidth||window.innerWidth;
  // Both CSS transitions can have different in-flight matrix values.
  const trackX=computedTranslation(pageTrack.current),inkX=computedTranslation(underline.current);
  const fraction=fractionalTrack(pageTrack.current,width,browsePosition.current);
  const old=browseSettle.current;
  if(old){browseMotion.current.interrupt(old.token,"interrupted");browseSettle.current=null;}
  if(pagerSettleTimer.current!==null){clearTimeout(pagerSettleTimer.current);pagerSettleTimer.current=null;}
  pageTrack.current?.classList.remove("is-settling");
  underline.current?.classList.remove("is-settling");
  pageTrack.current?.classList.add("is-finger-tracking");
  underline.current?.classList.add("is-finger-tracking");
  paintBrowse(trackX,inkX);
  browsePosition.current=fraction;
  return {width,fraction,trackX,inkX};
 };
 const finishPagerSettle=(token:MotionToken|null=browseSettle.current?.token??null)=>{
  const current=browseSettle.current;
  if(!current||!token||!browseMotion.current.owns(token))return;
  const width=pages.current?.clientWidth||1;
  if(Math.abs(computedTranslation(pageTrack.current)+current.target*width)>1)return;
  if(!browseMotion.current.finish(token,{paint:()=>{
   motionAuthority.current.run("browse",PROFILE_MOTION_WRITER_TABLE.browse,()=>{
    pageTrack.current?.style.setProperty("--luemi-tab-offset",(-current.target*100)+"%");
    underline.current?.style.setProperty("--luemi-tab-offset",(current.target*100)+"%");
    pageTrack.current?.style.setProperty("--luemi-drag","0px");
    underline.current?.style.setProperty("--luemi-underline-drag","0px");
   });
  },onCommit:()=>{
   browsePosition.current=current.target;
   pageTrack.current?.classList.remove("is-settling");
   underline.current?.classList.remove("is-settling");
   browseSettle.current=null;
   if(pagerSettleTimer.current!==null)clearTimeout(pagerSettleTimer.current);
   pagerSettleTimer.current=null;
   // Keep React reconciliation, inert changes and Nearby activation out of
   // the moving frame. The track/indicator have already reached the target.
   selectTab(current.target);
  }}))return;
 };
 const settleDrag=(targetIndex:number,token:MotionToken|null=null)=>{
  const target=Math.max(0,Math.min(tabs.length-1,targetIndex));
  // Freeze at the last visible matrix, including button/dot navigation mid-settle.
  if(!token)frozenBrowse();
  const c=browseMotion.current;
  if(!token){
   token=c.begin(browsePosition.current);
   if(!token)return;
   c.claim(token);
  }
  if(!c.settle(token,target))return;
  browseSettle.current={token,target};
  pageTrack.current?.classList.add("is-settling");
  underline.current?.classList.add("is-settling");
  // Flush one frozen frame BEFORE re-enabling original CSS transitions.
  void pageTrack.current?.offsetWidth;
  pageTrack.current?.classList.remove("is-finger-tracking");
  underline.current?.classList.remove("is-finger-tracking");
  motionAuthority.current.run("browse",PROFILE_MOTION_WRITER_TABLE.browse,()=>{
   pageTrack.current?.style.setProperty("--luemi-tab-offset",(-target*100)+"%");
   underline.current?.style.setProperty("--luemi-tab-offset",(target*100)+"%");
   pageTrack.current?.style.setProperty("--luemi-drag","0px");
   underline.current?.style.setProperty("--luemi-underline-drag","0px");
  });
  // Original transitionend remains primary. Fallback commits once only.
  pagerSettleTimer.current=window.setTimeout(()=>{
   // At >300ms the browser should have painted the terminal matrix.
   // A delayed transition has another frame to finish, never a stale commit.
   if(browseSettle.current?.token===token){
    if(Math.abs(computedTranslation(pageTrack.current)+target*(pages.current?.clientWidth||1))>1){
     pagerSettleTimer.current=window.setTimeout(()=>finishPagerSettle(token),80);
    }else finishPagerSettle(token);
   }
  },380);
 };
 const requestBrowseTab=(i:number)=>{
  if(gesture.current?.tracking)return;
  settleDrag(i);
 };
 useEffect(()=>()=>{inputOwnership.current.dispose();browseMotion.current.dispose();
  if(pagerSettleTimer.current!==null)window.clearTimeout(pagerSettleTimer.current);
 },[]);
 const down=(event:BrowseInput,kind:InputKind="pointer")=>{
  ensureBrowseMotion();
  if(event.isPrimary===false){inputOwnership.current.secondFinger();cancelSwipe();return;}
  if(event.pointerType==="mouse"&&event.button!==0)return;
  const target=event.target instanceof Element?event.target:null;
  if(!target)return;
  if(target.closest("[role=dialog],.discovery-filter-sheet,.fy-rail,.fy-expanded,.fy-manage"))return;
  // A feed card has one owner for horizontal photos and vertical information.
  // Parent browse pagination only starts outside its bounds (tabs/background).
  // This prevents Android's Touch adapter taking the lower-card swipe first.
  if(target.closest(".moonstone-feed-card"))return;
  const interactive=target.closest("button,a,input,textarea,select,[contenteditable]");
  // Browse touch starts can land on a ForYou/Nearby tile button after a
  // scroller layout tick. A TAP is still handled by its native onClick; only
  // an axis-confirmed horizontal DRAG claims the pager and suppresses click.
  // Keep modal controls, rails, edit fields and other custom gestures isolated.
  const tileSwipe=!!interactive?.matches("button")&&
    !!interactive.closest(".fy-scroll,.nb-scroll")&&
    !interactive.closest(".fy-rail,.fy-expanded,.fy-manage");
  if(interactive&&!tileSwipe&&
     !interactive.matches(".moonstone-name,.moonstone-profile-toggle,.discovery-top-tabs [role=tab]"))return;
  if(event.clientX-(pages.current?.getBoundingClientRect().left??0)<26)return;
  const serial=inputOwnership.current.begin(kind,event.pointerId,"browse");
  if(serial===null)return;
  inputOwnership.current.begin(kind,event.pointerId,"native");
  gesture.current={id:event.pointerId,kind,x:event.clientX,y:event.clientY,
   started:performance.now(),tracking:false,index:index,
   width:pages.current?.clientWidth||window.innerWidth,serial,token:null,
   originTrack:0,originInk:0,lastX:event.clientX};
 };
 const move=(event:BrowseInput,kind:InputKind="pointer")=>{
  const g=gesture.current;if(!g||g.kind!==kind||g.id!==event.pointerId||g.native)return;
  let x=event.clientX-g.x;const y=event.clientY-g.y;
  g.lastX=event.clientX;
  if(!g.tracking){
   if(Math.abs(y)>12&&Math.abs(y)>Math.abs(x)){
    inputOwnership.current.nativeScroll(g.serial);g.native=true;return;
   }
   if(Math.abs(x)<6||Math.abs(x)<Math.abs(y)*1.2)return;
   // Axis direction above already distinguished native pan-y from browse pan-x.
   // A resting scrollTop > 0 must NOT disable horizontal swipes for the entire
   // ForYou/Nearby scroller. Native vertical motion retains exclusive ownership.
   if(!event.cancelable){
    inputOwnership.current.nativeScroll(g.serial);g.native=true;return;
   }
   if(!inputOwnership.current.claim("browse",g.serial))return;
   const frozen=frozenBrowse();
   g.tracking=true;g.width=frozen.width;g.index=frozen.fraction;
   g.originTrack=frozen.trackX;g.originInk=frozen.inkX;
   // The axis threshold is a recognition phase, not movement of the track.
   // Start from the visible frame when ownership is claimed.
   g.x=event.clientX;g.started=performance.now();x=0;
   g.token=browseMotion.current.begin(g.index);
   if(g.token)browseMotion.current.claim(g.token);
   if(kind==="pointer")try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* older WebView */}
  }
  if(!g.token||!inputOwnership.current.owns("browse",g.serial))return;
  if(event.cancelable)event.preventDefault();
  const limited=(g.index<=.001&&x>0)||(g.index>=tabs.length-1-.001&&x<0);
  const shift=limited?x*.22:Math.max(-g.width,Math.min(g.width,x));
  const trackX=g.originTrack+shift,inkX=g.originInk-shift/3;
  // Coalesced one RAF with generation guard; no React renders during move.
  browseMotion.current.schedulePaint(g.token,trackX,()=>paintBrowse(trackX,inkX));
 };
 const up=(event:BrowseInput,cancel=false,kind:InputKind="pointer")=>{
  const g=gesture.current;if(!g||g.kind!==kind||g.id!==event.pointerId)return;
  gesture.current=null;
  if(!g.tracking||!g.token){
   if(g.native)inputOwnership.current.finish("native",g.serial);
   else {
    // Release only this component's candidates. Another recognizer may still
    // process its native touchend after the synthetic pointerup.
    inputOwnership.current.finishCandidate(g.serial,"browse");
    inputOwnership.current.finishCandidate(g.serial,"native");
   }
   return;
  }
  if(!inputOwnership.current.finish("browse",g.serial))return;
  if(kind==="pointer")try{if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);}catch{/* implicit release */}
  const x=event.clientX-g.x,elapsed=Math.max(1,performance.now()-g.started);
  const velocity=Math.abs(x)/elapsed;
  const rawTarget=!cancel&&(Math.abs(x)>g.width*.18||velocity>.55)
   ?Math.round(g.index)+(x<0?1:-1):Math.round(g.index);
  const target=Math.max(0,Math.min(tabs.length-1,rawTarget));
  clickBlockUntil.current=performance.now()+260;
  // Flush the release position before cancelling a pending finger RAF. The
  // CSS settle now starts at the actual final pointer location, not an older
  // composited frame.
  const limited=(g.index<=.001&&x>0)||(g.index>=tabs.length-1-.001&&x<0);
  const shift=limited?x*.22:Math.max(-g.width,Math.min(g.width,x));
  browseMotion.current.paint(g.token,g.originTrack+shift,
   ()=>paintBrowse(g.originTrack+shift,g.originInk-shift/3));
  settleDrag(target,g.token);
 };
 const cancelSwipe=()=>{const g=gesture.current;gesture.current=null;
  if(!g)return;
  inputOwnership.current.cancel();
  if(g.tracking){
   if(g.token)browseMotion.current.cancel(g.token,"gesture-cancel");
   settleDrag(index);
  }
 };
 // Android WebView can cancel Pointer Events as soon as its native pan recognizer
 // takes over. A non-passive touchmove recognizes horizontal intent on the same
 // surface and prevents only that gesture; vertical scrolling stays native.
 useEffect(()=>{
  const surfaces=[pages.current,topTabsSurface.current].filter((node):node is HTMLDivElement=>!!node);
  const input=(touch:Touch,event:TouchEvent,el:HTMLElement):BrowseInput=>({
   pointerId:touch.identifier,clientX:touch.clientX,clientY:touch.clientY,
   target:event.target,currentTarget:el,cancelable:event.cancelable,
   preventDefault:()=>event.preventDefault(),isPrimary:true,pointerType:"touch"
  });
  const cleanups=surfaces.map(el=>{
   const start=(event:TouchEvent)=>{
    if(event.touches.length!==1){cancelSwipe();return;}
    down(input(event.changedTouches[0],event,el),"touch");
   };
   const track=(event:TouchEvent)=>{
    if(event.touches.length!==1){cancelSwipe();return;}
    move(input(event.touches[0],event,el),"touch");
   };
   const end=(event:TouchEvent)=>{
    for(const touch of Array.from(event.changedTouches))up(input(touch,event,el),false,"touch");
   };
   const cancel=(event:TouchEvent)=>{
    for(const touch of Array.from(event.changedTouches))up(input(touch,event,el),true,"touch");
   };
   el.addEventListener("touchstart",start,{passive:true});
   el.addEventListener("touchmove",track,{passive:false});
   el.addEventListener("touchend",end,{passive:true});
   el.addEventListener("touchcancel",cancel,{passive:true});
   return ()=>{el.removeEventListener("touchstart",start);el.removeEventListener("touchmove",track);
    el.removeEventListener("touchend",end);el.removeEventListener("touchcancel",cancel);};
  });
  return ()=>cleanups.forEach(cleanup=>cleanup());
 });
 suspendBrowse.current=()=>{
  cancelSwipe();
  const pending=browseSettle.current;
  if(!pending)return;
  browseMotion.current.cancel(pending.token,"external");browseSettle.current=null;
  if(pagerSettleTimer.current!==null)clearTimeout(pagerSettleTimer.current);
  pagerSettleTimer.current=null;
  pageTrack.current?.classList.remove("is-finger-tracking","is-settling");
  underline.current?.classList.remove("is-finger-tracking","is-settling");
  pageTrack.current?.classList.add("is-finger-tracking");
  underline.current?.classList.add("is-finger-tracking");
  motionAuthority.current.run("browse",PROFILE_MOTION_WRITER_TABLE.browse,()=>{
   pageTrack.current?.style.setProperty("--luemi-tab-offset",(-index*100)+"%");
   pageTrack.current?.style.setProperty("--luemi-drag","0px");
   underline.current?.style.setProperty("--luemi-tab-offset",(index*100)+"%");
   underline.current?.style.setProperty("--luemi-underline-drag","0px");
  });
  void pageTrack.current?.offsetWidth;
  pageTrack.current?.classList.remove("is-finger-tracking");
  underline.current?.classList.remove("is-finger-tracking");
  browsePosition.current=index;
 };
 useEffect(()=>{
  const stop=()=>suspendBrowse.current();
  const hidden=()=>{if(document.hidden)stop();};
  window.addEventListener("blur",stop);document.addEventListener("visibilitychange",hidden);
  return ()=>{window.removeEventListener("blur",stop);document.removeEventListener("visibilitychange",hidden);};
 },[]);

 useEffect(()=>{if(mainTab!=="discover"||person||demoVisitor||accountOpen)suspendBrowse.current();},[mainTab,person,demoVisitor,accountOpen]);
 const backRef=useRef<()=>void>(()=>{});
 backRef.current=()=>{
  if(matched){setMatched(null);return;}
  if(feedActionOpen){feedActionBackRef.current?.();return;}
  if(filterOpen){setFilterOpen(false);return;}
  if(person||demoVisitor){if(visitorBackRef.current?.())return;setPerson(null);setDemoVisitor(null);return;}
  if(chatThreadOpen){chatBackRef.current?.();return;}
  if(demoChatOpen){closeDemoChat();return;}
  if(accountOpen){setAccountOpen(false);return;}
  if(mainTab==="profile"&&profileBackRef.current?.())return;
  if(mainTab!=="discover"){setMainTab("discover");return;}
  if(browse!=="feed"){requestBrowseTab(0);return;}
 };
 const canNavigateBack=!!matched||feedActionOpen||chatThreadOpen||filterOpen||!!person||!!demoVisitor||accountOpen||
  mainTab!=="discover";
 const invokeBack=useCallback(()=>backRef.current(),[]);
 useEffect(()=>{
  registerBack?.(canNavigateBack?invokeBack:null);
  return()=>registerBack?.(null);
 },[canNavigateBack,invokeBack,registerBack]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==="Escape")backRef.current();};
  window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);},[]);
 return <section className="discovery-app real-discovery-home"
  data-feed-visible={mainTab==="discover"?"true":"false"} data-browse-page={browse} data-profile-renderer={androidWebView?"android":"standard"} data-profile-mode={mainTab==="profile"||!!person||!!demoVisitor?"true":"false"}
  data-main-tab={mainTab} data-chat-thread={chatThreadOpen?"true":"false"}>
  <div className="discovery-ambient" aria-hidden="true"/>
  <div className="discovery-photo-ambient" aria-hidden="true" data-is-scrubbing="false">
   <div className="discovery-photo-ambient-current"/>
   <div className="discovery-photo-ambient-next"/>
   <div className="discovery-photo-ambient-tint"/>
  </div>
  {mainTab==="discover"&&<GlobalHeader ref={header} mode="browse"/>}
  <div className="discovery-main-panels">
   <section className="discovery-panel discovery-browse-panel" hidden={mainTab!=="discover"}>
    <div className="discovery-top-tabs" ref={topTabsSurface} role="tablist" aria-label="Разделы знакомств"
     onKeyDown={e=>{const next=e.key==="ArrowRight"?Math.min(2,index+1):
      e.key==="ArrowLeft"?Math.max(0,index-1):e.key==="Home"?0:e.key==="End"?2:-1;
      if(next<0)return;e.preventDefault();requestBrowseTab(next);}}
     onPointerDown={e=>{if(e.pointerType!=="touch")down(e);}}
     onPointerMove={e=>{if(e.pointerType!=="touch")move(e);}}
     onPointerUp={e=>{if(e.pointerType!=="touch")up(e);}}
     onPointerCancel={e=>{if(e.pointerType!=="touch")up(e,true);}}
     onLostPointerCapture={e=>{if(e.pointerType!=="touch")up(e,true);}}>
     {tabs.map(([id,label,TabIcon],i)=><button key={id} type="button" role="tab" className={browse===id?"active":""}
      aria-selected={browse===id} tabIndex={browse===id?0:-1}
      onClick={()=>{if(performance.now()<clickBlockUntil.current)return;if(id==="feed"&&browse==="feed")setFilterOpen(true);else requestBrowseTab(i);}}>
      <TabIcon aria-hidden="true"/><span>{label}</span>{id==="feed"&&<ChevronDown className="orchid-tab-filter-arrow" aria-hidden="true"/>}</button>)}
     <span className="discovery-tab-underline" ref={underline} aria-hidden="true"
      style={{"--luemi-tab-offset":index*100+"%"} as CSSProperties}/>
    </div>
    <div className="discovery-pages" ref={pages}
     onPointerDown={e=>{if(e.pointerType!=="touch")down(e);}}
     onPointerMove={e=>{if(e.pointerType!=="touch")move(e);}}
     onPointerUp={e=>{if(e.pointerType!=="touch")up(e);}}
     onPointerCancel={e=>{if(e.pointerType!=="touch")up(e,true);}}
     onLostPointerCapture={e=>{if(e.pointerType!=="touch")cancelSwipe();}}
     onClickCapture={e=>{if(performance.now()<clickBlockUntil.current){e.preventDefault();e.stopPropagation();}}}>
     <div className="discovery-page-track" ref={pageTrack}
      onTransitionEnd={e=>{if(e.target===e.currentTarget&&e.propertyName==="transform")finishPagerSettle();}}
      style={{"--luemi-tab-offset":(-index*100)+"%"} as CSSProperties}>
      {tabs.map(([id,label])=><section key={id} className="discovery-page" role="tabpanel" aria-label={label}
       aria-hidden={browse!==id} inert={browse!==id}>
       {id==="feed"&&demoMode&&qaAllowed?<DemoFeedSandbox key="demo-preview" draft={feedDraft}
        active={mainTab==="discover"&&browse==="feed"} onOpenProfile={visitor=>{setDemoLikesProfile(false);setDemoVisitor(visitor);}}
         onExit={()=>{setDemoVisitor(null);autoDemoShown.current=true;setDemoMode(false);}}/>:
       <LiveDeck key={id+"-"+feedDraft.searchScope+"-"+cityEpoch} active={mainTab==="discover"&&browse===id} tab={id} draft={feedDraft}
        initialFeed={scopeOverride||cityEpoch?null:initialFeed} saved={savedIds} onSave={onSave} filters={filters}
        onEditFilters={()=>setFilterOpen(true)} qaAllowed={qaAllowed} onTryDemo={()=>{if(qaAllowed)setDemoMode(true);}}
        onEmptyFeed={offerDemoOnEmpty} onSearchScopeChange={setScopeOverride}
        hiddenIds={hiddenIds} onHide={onHide} onFirstScreenReady={onFirstScreenReady}
        registerActionMenuBack={id==="feed"?registerFeedActionBack:undefined}
        onScrollTop={top=>onScrollTop(id,top)}
        onEditLocation={()=>setMainTab("profile")}
        onPerson={setPerson} onMatched={(matchedPerson,matchId)=>setMatched({person:matchedPerson,matchId})}/> }
      </section>)}
     </div>
    </div>
   </section>
   <section className="discovery-panel discovery-likes-panel" hidden={mainTab!=="likes"}>
    <LikesGallery active={mainTab==="likes"} qaAllowed={qaAllowed} queue={profileReactions} onPerson={openPersonById}
     onDemoPerson={visitor=>{setDemoLikesProfile(true);setDemoVisitor(visitor);}} onChat={openGalleryChat}/>
   </section>
   <section className="discovery-panel real-discovery-chat-panel" hidden={mainTab!=="chats"}>
    {mainTab==="chats"&&(qaAllowed&&demoChatOpen?
     <Suspense fallback={<div className="lc-state" role="status"><span className="lc-spinner"/>Открываем переписку…</div>}>
      <DemoChatSurface onExit={closeDemoChat} profileOpen={!!demoVisitor} onOpenProfile={setDemoVisitor} onThreadChange={onThreadChange}
      registerThreadBack={registerChatBack}/></Suspense>:
     <RealChats initialThread={initialThread} onOpenProfile={openPersonById} profileOpen={!!person}
      onThreadChange={onThreadChange} registerThreadBack={registerChatBack} onUnreadCount={setChats}
      onDiscover={()=>setMainTab("discover")} onOpenDemo={qaAllowed?()=>setDemoChatOpen(true):undefined}/>)}

   </section>
   <section className="discovery-panel discovery-profile-panel" hidden={mainTab!=="profile"}>
    {owner?<ProfileMaster data={owner} mode="owner" ownerDetails={draft} onClose={()=>setMainTab("discover")}
      onEdit={onEdit} onSettings={()=>setAccountOpen(true)} onReveal={()=>{setAccountOpen(true);onReveal?.();}}
      registerBack={registerProfileBack}
      onMotionProgress={(progress,dragging)=>header.current?.setProfileProgress(progress,dragging)}
      active={mainTab==="profile"&&!person&&!demoVisitor}/>:<LuemiEmptyState icon={UserRound} title="Анкета готовится"
      description="Заверши публикацию, чтобы увидеть свой профиль.">
      <button type="button" className="discovery-glass-button" onClick={()=>setAccountOpen(true)}>Открыть настройки</button>
     </LuemiEmptyState>}
   </section>
  </div>
  {demoVisitor&&qaAllowed&&<VisitorProfileRoute key={"demo-"+demoVisitor.id} data={fromDemoPerson(demoVisitor)}
    onExit={()=>setDemoVisitor(null)} registerBack={registerVisitorBack} chatEdgeBack={chatThreadOpen}
    reactionNotices={reactionNotices}
    demoReactions={demoChatOpen?undefined:{demo:true,busy:false,error:"",
     state:{outgoing:demoOutgoing??demoInitial?.outgoing??null,incoming:demoInitial?.incoming??null,
      matchId:demoInitial?.matchId??(demoInitial?.incoming&&demoOutgoing?"fixture-match-"+demoVisitor.id:null)},
     pendingKind:demoReaction?.phase==="pending"&&isProfileLike(demoReaction.kind)?demoReaction.kind:null,
     send:kind=>profileReactions.enqueue({id:demoVisitor.id,name:demoVisitor.name,demo:true},kind)}}/>}
  {person&&<VisitorProfileRoute key={person.id} data={visitorToMaster(person)}
   onExit={()=>setPerson(null)} registerBack={registerVisitorBack} chatEdgeBack={chatThreadOpen} reactionsEnabled={realMatchPilot.enabled}
   reactionNotices={reactionNotices}
   reactionAction={profileReactions.actions.get(profileReactionKey(person))}
   onQueueReaction={kind=>profileReactions.enqueue({id:person.id,name:person.name},kind)}
   onConversation={(matchId,conversationId)=>{
    setPerson(null);
    if(chatThreadOpen)return;
    setInitialThread({id:matchId,conversationId,peerId:person.id,peerProfileId:person.id,
     peerName:person.name,peerPhotoUrl:person.photos[0]?.url??null,
     createdAt:new Date().toISOString(),interests:[],seen:true});
    setChatThreadOpen(true);setMainTab("chats");
   }}/>}
  {!person&&!demoVisitor&&<ProfileReactionNotices notices={mainTab==="likes"?
   profileReactions.notices.filter(notice=>notice.target.surface!=="gallery"):profileReactions.notices} undo={profileReactions.undo}/>}
  {matched&&<div className="luemi-match-overlay">
   <div ref={matchDialogRef} tabIndex={-1} className="luemi-match-card" role="dialog" aria-modal="true" aria-label="Взаимная симпатия"><div className="luemi-match-avatars"><LuemiAvatar name={matched.person.name} src={matched.person.photos[0]?.url}/><Heart size={24}/></div>
    <p className="luemi-match-kicker">Это взаимно</p><h2>Вы понравились друг другу</h2>
    <p>{matched.person.name} появится в новых совпадениях. Переписка начнётся только после первого сообщения.</p>
    <button type="button" className="luemi-match-primary" onClick={()=>{setMatched(null);setMainTab("chats");}}>Написать</button>
    <button type="button" disabled title="Подарки будут подключены после запуска Stars ledger">Подарок · скоро</button>
    <button type="button" onClick={()=>setMatched(null)}>Продолжить знакомства</button>
   </div></div>}
  {!chatThreadOpen&&!demoChatOpen&&<LuemiBottomNavigation items={navigationItems} value={mainTab} counts={{likes,chats}}
   onChange={id=>{setPerson(null);setDemoVisitor(null);setChatThreadOpen(false);setInitialThread(undefined);setMainTab(id);}}/>}
  {accountOpen&&<div className="discovery-modal-backdrop real-discovery-account-modal"
   onClick={()=>setAccountOpen(false)}>
   <section ref={accountDialogRef} tabIndex={-1} className="real-discovery-account-sheet" role="dialog" aria-modal="true" aria-label="Настройки профиля"
    onClick={e=>e.stopPropagation()}>
    <button data-modal-initial className="real-discovery-account-close" type="button" onClick={()=>setAccountOpen(false)}>Закрыть</button>
    <div>{accountPanel}</div>
    {liveLocation.settings}
    {qaAllowed&&<button className="discovery-glass-button" type="button" onClick={()=>{
     setAccountOpen(false);setPerson(null);setMainTab("discover");setDemoMode(true);requestBrowseTab(0);
    }}><Images size={16}/> Проверить 6 тестовых анкет</button>}
    <button className="discovery-glass-button" type="button" onClick={()=>{setAccountOpen(false);onEdit();}}>Редактировать анкету</button>
   </section>
  </div>}
 {liveLocation.dialog}
 <RealFeedFilters open={filterOpen} filter={filters} interestCount={draft.interests.length}
    onClose={()=>setFilterOpen(false)} onApply={next=>{
     setFilters(next);setFilterOpen(false);setPerson(null);setMainTab("discover");requestBrowseTab(0);
    }}/>
 </section>;
}

