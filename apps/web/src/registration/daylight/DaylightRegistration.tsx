import {useCallback,useEffect,useLayoutEffect,useRef,useState} from "react";
import {ArrowLeft,ArrowRight,Camera,Check,Heart,MapPin,UserRound,UsersRound,CalendarDays,LockKeyhole} from "lucide-react";
import {GeoPicker} from "../GeoPicker";
import {PhotoSorter,type PhotoItem} from "../PhotoSorter";
import {DoubleAgeRange,RegistrationConsent} from "../Steps";
import {birthDateValid,cleanName,goals,nameValid,validateStep,type RegistrationDraft} from "../model";
import {findExactDuplicatePhotoIds} from "../v2/duplicate-photos";
import "./daylight-registration.css";

const stages=[
 {title:"Давай знакомиться",label:"ТВОИ ДАННЫЕ",detail:"Точную дату рождения никто не увидит. В анкете будет только возраст.",icon:UserRound},
 {title:"Где ты сейчас?",label:"МЕСТО ЗНАКОМСТВ",detail:"Выбери город. Точные координаты в анкете не показываются.",icon:MapPin},
 {title:"Кого хочешь встретить?",label:"ПРЕДПОЧТЕНИЯ",detail:"Выбирай то, что подходит именно тебе. Это можно поменять позже.",icon:Heart},
 {title:"Покажи себя",label:"ФОТОГРАФИИ",detail:"Добавь от трёх до шести свежих фото. Первое станет обложкой анкеты.",icon:Camera},
 {title:"Вот как тебя увидят",label:"ПРЕДПРОСМОТР",detail:"Проверь анкету. До подтверждения она не появится у других.",icon:Check},
];
type Props={
 draft:RegistrationDraft;patch:(value:Partial<RegistrationDraft>)=>void;photos:PhotoItem[];
 addPhotos:(files:File[])=>void;removePhoto:(id:string)=>void;movePhoto:(from:number,to:number)=>void;
 onSave:()=>void;onExit:()=>void;registerBack:(callback:()=>void)=>void;onRetryStorage:()=>void;
 serverSaving:boolean;serverStatus:string;mediaStatus?:string;storageError:string|null;restored:boolean;resumeReview:boolean;
};
function issue(draft:RegistrationDraft,stage:number,photos:PhotoItem[]){
 switch(stage){
  case 0:
   if(!nameValid(draft.name))return "Введи имя: от 2 до 48 букв.";
   if(!birthDateValid(draft.day,draft.month,draft.year))return "Укажи корректную дату рождения. LUEMI доступен с 18 лет.";
   if(draft.gender!=="man"&&draft.gender!=="woman")return "Выбери, как показать тебя в подборе.";
   if(!draft.trialConsent)return "Подтверди условия регистрации.";
   return null;
  case 1:return validateStep(draft,3,photos.length,new Date(),"live");
  case 2:return validateStep(draft,4,photos.length,new Date(),"live");
  case 3:return photos.length>=3&&photos.length<=6&&photos.every(photo=>photo.status==="ready")?null:"Нужно от трёх до шести готовых фотографий.";
  default:return validateStep(draft,6,photos.length,new Date(),"live");
 }
}
function initialStep(draft:RegistrationDraft,photos:PhotoItem[],review:boolean){
 for(let stage=0;stage<4;stage++)if(issue(draft,stage,photos))return stage;
 return review?4:3;
}
function AudienceIcon({kind}:{kind:"women"|"men"|"everyone"}){
 if(kind==="everyone")return <UsersRound size={20} strokeWidth={1.7} aria-hidden="true"/>;
 return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  {kind==="women"?<><circle cx="12" cy="9" r="5.5"/><path d="M12 14.5V22m-3.2-3.8h6.4"/></>:
    <><circle cx="9.5" cy="14.5" r="5.5"/><path d="m13.4 10.6 7-7m0 0h-5m5 0v5"/></>}
 </svg>;
}
function years(draft:RegistrationDraft){
 const today=new Date(), now=Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate());
 const birth=Date.UTC(today.getUTCFullYear(),Number(draft.month)-1,Number(draft.day));
 return today.getUTCFullYear()-Number(draft.year)-(now<birth?1:0);
}
export function DaylightRegistration(p:Props){
 const {draft,photos,onExit,serverSaving}=p;
 const [stage,setStage]=useState(()=>p.restored?initialStep(draft,photos,p.resumeReview):0);
 const [message,setMessage]=useState("");
 const [checking,setChecking]=useState(false);
 const [activePhoto,setActivePhoto]=useState(0);
 const intro=useRef(true),mounted=useRef(false),restored=useRef(p.restored),busy=useRef(false);
 const root=useRef<HTMLElement>(null),body=useRef<HTMLDivElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const nativeBack=Boolean(window.Telegram?.WebApp?.BackButton);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{
  if(p.restored&&!restored.current){restored.current=true;setStage(initialStep(draft,photos,p.resumeReview));}
 },[p.restored,p.resumeReview,draft,photos]);
 useLayoutEffect(()=>{
  const viewport=window.visualViewport;
  function fit(){
   const value=viewport&&viewport.scale===1?Math.round(viewport.height+viewport.offsetTop):window.innerHeight;
   root.current?.style.setProperty("--daylight-height",value+"px");
  }
  fit();viewport?.addEventListener("resize",fit);viewport?.addEventListener("scroll",fit);window.addEventListener("resize",fit);
  return()=>{viewport?.removeEventListener("resize",fit);viewport?.removeEventListener("scroll",fit);window.removeEventListener("resize",fit);};
 },[]);
 useEffect(()=>{
  body.current?.scrollTo(0,0);
  if(!intro.current)heading.current?.focus({preventScroll:true});
  intro.current=false;
 },[stage]);
 const go=useCallback((target:number)=>{
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  setMessage("");setActivePhoto(0);setStage(target);
 },[]);
 const back=useCallback(()=>{
  if(busy.current||serverSaving)return;
  if(stage===0)onExit();else go(stage-1);
 },[stage,go,onExit,serverSaving]);
 const {registerBack}=p;
 useEffect(()=>{registerBack(back);return()=>registerBack(()=>{});},[back,registerBack]);
 const advance=async()=>{
  if(busy.current||p.serverSaving)return;
  const problem=issue(draft,stage,photos);
  if(problem){setMessage(problem);return;}
  if(stage===4){
   const unready=[0,1,2,3].find(index=>issue(draft,index,photos));
   if(unready!==undefined){go(unready);return;}
   p.onSave();return;
  }
  if(stage!==3){go(stage+1);return;}
  busy.current=true;setChecking(true);setMessage("");
  try{
   const duplicate=await findExactDuplicatePhotoIds(photos);
   if(!mounted.current)return;
   if(duplicate.length)setMessage("Есть одинаковые фотографии. Замени повторяющиеся снимки.");
   else go(4);
  }catch{if(mounted.current)setMessage("Не удалось проверить фото. Попробуй ещё раз.");}
  finally{busy.current=false;if(mounted.current)setChecking(false);}
 };
 const patch=(value:Partial<RegistrationDraft>)=>{setMessage("");p.patch(value);};
 const step=stages[stage];
 const photo=photos[activePhoto];
 const cta=["Указать город","К предпочтениям","К фотографиям","Посмотреть анкету","Создать анкету"][stage];
 const count=photos.filter(item=>item.status==="ready").length;
 const birthValue=[draft.year,draft.month,draft.day].every(Boolean)
  ?draft.year+"-"+draft.month.padStart(2,"0")+"-"+draft.day.padStart(2,"0"):"";
 const dobMax=new Date();dobMax.setFullYear(dobMax.getFullYear()-18);
 const maxDate=[dobMax.getFullYear(),dobMax.getMonth()+1,dobMax.getDate()].map(x=>String(x).padStart(2,"0")).join("-");
 return <main className="daylight-registration" ref={root} data-native-back={nativeBack?"yes":"no"} data-stage={stage} aria-label="Регистрация LUEMI">
  <header className="daylight-header">
   <div className="daylight-top">
    {!nativeBack&&<button type="button" className="daylight-icon-button" aria-label="Назад" onClick={back} disabled={checking||p.serverSaving}><ArrowLeft size={20}/></button>}
    <img className="daylight-mark" src="/assets/brand/luemi-daylight.svg" alt="LUEMI"/>
    <span className="daylight-counter" aria-hidden="true">{stage+1} / 5</span>
   </div>
   <div className="daylight-progress" role="progressbar" aria-label="Прогресс регистрации" aria-valuenow={stage+1} aria-valuemin={1} aria-valuemax={5}>
    {stages.map(({label,icon:StepIcon},index)=><span key={label} data-state={index===stage?"current":index<stage?"complete":"later"} aria-hidden="true"><StepIcon size={16} strokeWidth={1.8}/></span>)}
   </div>
  </header>
  <div ref={body} className="daylight-scroll">
   <section key={stage} className="daylight-content" aria-labelledby="daylight-title">
    <div className={"orchid-heading orchid-heading--"+stage}>
     <div className="daylight-kicker">{step.label}</div>
     <h1 ref={heading} id="daylight-title" tabIndex={-1}>{step.title}</h1>
     <p className="daylight-detail">{step.detail}</p>
     {stage===0&&<div className="orchid-id-decoration" aria-hidden="true"><UserRound size={52} strokeWidth={1.15}/><span>✦</span></div>}
     {stage===1&&<div className="orchid-map" aria-hidden="true">
      <svg viewBox="0 0 296 86" fill="none" preserveAspectRatio="xMidYMid slice"><path d="M-20 66 64 10l69 3 52 47 102-15 32-35M5 5l58 57 42-16 46-45M11 107l77-32 84 1 36-79M238-13l9 54 46 45" stroke="white" strokeWidth="5"/><path d="m-20 32 67 5 31-23 26 33 55 30 49-21 29 4 25-42 52 10" stroke="#ad80ce" strokeWidth="2" strokeDasharray="4 5"/><circle cx="167" cy="50" r="21" fill="#dcc4ee"/><circle cx="167" cy="50" r="8" fill="#8353ad"/><circle cx="167" cy="50" r="3" fill="white"/></svg>
     </div>}
    </div>
    {stage===0&&<div className="daylight-fields orchid-identity">
     <div className="orchid-person-card">
      <label className="daylight-label"><span><UserRound size={15}/> Твоё имя</span><input aria-label="Твоё имя" value={draft.name} placeholder="Например, Алекс" autoComplete="given-name" maxLength={48} onChange={event=>patch({name:cleanName(event.target.value)})}/></label>
      <label className="daylight-label"><span><CalendarDays size={15}/> Дата рождения</span><input aria-label="Дата рождения" type="date" min="1900-01-01" max={maxDate} value={birthValue} autoComplete="bday" onChange={event=>{const [year="",month="",day=""]=event.target.value.split("-");patch({year,month,day});}}/></label>
     </div>
      <fieldset><legend>Я</legend><div className="daylight-segments orchid-gender">{([["woman","Женщина"],["man","Мужчина"]] as const).map(([id,label])=><button type="button" key={id} aria-pressed={draft.gender===id} onClick={()=>patch({gender:id})}><AudienceIcon kind={id==="woman"?"women":"men"}/><span>{label}</span></button>)}</div></fieldset>
      <RegistrationConsent data={draft} patch={patch}/>
    </div>}
    {stage===1&&<div className="daylight-fields orchid-location"><GeoPicker data={draft} patch={patch} fieldError={message||undefined} clearFieldError={()=>setMessage("")}/></div>}
    {stage===2&&<div className="daylight-fields orchid-preferences">
      <fieldset><legend>Хочу знакомиться</legend><div className="daylight-segments orchid-audience">{([["women","С женщинами"],["men","С мужчинами"],["everyone","Со всеми"]] as const).map(([id,label])=><button type="button" key={id} aria-pressed={draft.audience===id} onClick={()=>patch({audience:id})}><span className="orchid-choice-icon"><AudienceIcon kind={id}/></span><span>{label}</span>{draft.audience===id?<Check className="orchid-choice-status" size={16} aria-hidden="true"/>:<span className="orchid-choice-status" aria-hidden="true"/>}</button>)}</div></fieldset>
      <div className="orchid-match-settings"><DoubleAgeRange min={draft.ageMin} max={draft.ageMax} onChange={(ageMin,ageMax)=>patch({ageMin,ageMax})}/>
      <label className="daylight-label">Цель знакомства<select aria-label="Цель знакомства" value={draft.goal||"undecided"} onChange={event=>patch({goal:event.target.value as RegistrationDraft["goal"]})}>
      {goals.map(goal=><option key={goal.id} value={goal.id}>{goal.label}</option>)}</select></label></div>
    </div>}
    {stage===3&&<div className="daylight-fields orchid-photos">
     <div className="orchid-photo-heading"><span>ТВОЯ ГАЛЕРЕЯ</span><p className="daylight-note" role="status"><strong>{count} / 6</strong> готовых фото</p></div>
     <PhotoSorter photos={photos} addPhotos={files=>{setMessage("");p.addPhotos(files);}} removePhoto={id=>{setMessage("");p.removePhoto(id);}} movePhoto={p.movePhoto}/>
     {p.mediaStatus&&<p role="status">{p.mediaStatus}</p>}
    </div>}
    {stage===4&&<div className="daylight-fields orchid-review">
     <div className="daylight-preview"><div className="orchid-preview-mark"><LockKeyhole size={13} aria-hidden="true"/> Только ты видишь</div>
      {photo&&<img src={photo.src} alt="Фото для анкеты"/>}
      <div className="daylight-preview-text"><strong>{draft.name}, {years(draft)}</strong><span><MapPin size={14}/>{draft.city}</span></div>
     </div>
     {photos.length>1&&<div className="daylight-photo-pager" aria-label="Фотографии анкеты">{photos.map((item,index)=><button type="button" key={item.id} aria-label={"Фото "+(index+1)} aria-pressed={index===activePhoto} onClick={()=>setActivePhoto(index)}>{item.src&&<img src={item.src} alt="" draggable={false}/>}</button>)}</div>}
     <details className="daylight-bio"><summary>Добавить пару слов о себе <span>необязательно</span></summary>
      <label className="daylight-label">О себе<textarea maxLength={750} value={draft.about} onChange={event=>patch({about:event.target.value})} placeholder="Что тебе сейчас интересно?"/></label>
     </details>
     <button type="button" className="daylight-text-button" onClick={()=>go(3)} disabled={p.serverSaving}>Изменить фотографии</button>
    </div>}
    {p.storageError&&<p className="daylight-error" role="alert">Черновик не сохранился на устройстве. <button type="button" onClick={p.onRetryStorage}>Повторить</button></p>}
    {message&&<p role="alert" className="daylight-error">{message}</p>}
    {p.serverStatus&&stage===4&&<p role="status" className="daylight-error">{p.serverStatus}</p>}
   </section>
  </div>
  <footer className="daylight-footer"><button type="button" className="daylight-primary" disabled={checking||p.serverSaving} onClick={()=>{void advance();}}><span>{checking?"Проверяем фото…":p.serverSaving?"Сохраняем…":cta}</span><ArrowRight size={20}/></button></footer>
 </main>;
}
