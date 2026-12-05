import {useMemo,useState} from "react";
import {ArrowRight,Bookmark,Compass,Globe2,MapPin,SlidersHorizontal,UsersRound} from "lucide-react";
import type {RegistrationDraft} from "../registration/model";
import type {RealPublishedProfile} from "../registration/real-live-client";
import {Flag} from "../ui/Flag";
import {itemOf} from "../ui/InterestCatalog";
import "./nearby.css";
import "./orchid-nearby.css";

type Scope="nearby"|"city"|"country"|"world";
const nearbyLimitKm=100;
const normalize=(value:string)=>value.trim().normalize("NFC").toLocaleLowerCase("ru");
function sameCity(person:RealPublishedProfile,draft:RegistrationDraft){
 return !!draft.city&&!!draft.countryCode&&person.countryCode===draft.countryCode&&normalize(person.city)===normalize(draft.city);
}
function hasNearbyDistance(person:RealPublishedProfile){
 return typeof person.distanceKm==="number"&&Number.isFinite(person.distanceKm)&&person.distanceKm>=0&&person.distanceKm<=nearbyLimitKm;
}
function Tile({person,draft,saved,onPerson,onSave,priority}:{
 person:RealPublishedProfile;draft:RegistrationDraft;saved:boolean;
 onPerson:(person:RealPublishedProfile)=>void;onSave:(id:string)=>void;priority:boolean
}){
 const photo=person.photos[0];
 const common=draft.interests.find(id=>person.interests.includes(id));
 const interest=common?itemOf(common)?.name:null;
 const local=sameCity(person,draft);
 return <article className="nb-card">
  <button className="nb-photo" type="button" onClick={()=>onPerson(person)}
   aria-label={"Открыть профиль "+person.name+", "+person.age}>
   <span className="nb-photo-initial" aria-hidden="true">{Array.from(person.name.trim())[0]||"·"}</span>
   {photo&&<img src={photo.url} alt="" loading={priority?"eager":"lazy"}
    decoding="async" draggable={false}
    onError={event=>{event.currentTarget.style.visibility="hidden";}}/>}
   <span className="nb-photo-shade" aria-hidden="true"/>
   <span className="nb-person"><strong>{person.name}, {person.age}</strong>
    <span><Flag code={person.countryCode} size={15}/><span>{person.city}</span></span>
   </span>
   {local&&<span className="nb-card-area"><MapPin size={11} aria-hidden="true"/> Твой город</span>}
  </button>
  <button type="button" className={"nb-bookmark"+(saved?" is-saved":"")}
   aria-pressed={saved} title="Закладка сохраняется только в этой сессии"
   aria-label={(saved?"Убрать временную закладку: ":"Отметить в этой сессии: ")+person.name}
   onClick={()=>onSave(person.id)}>
   <Bookmark size={18} strokeWidth={1.9} fill={saved?"currentColor":"none"}/>
  </button>
  {interest&&<div className="nb-interest"><span aria-hidden="true">✦</span><span>{interest}</span></div>}
 </article>;
}
export function RealNearby({draft,people,onPerson,saved,onSave,onMore,hasMore,moreBusy,onEditLocation,onExpandWorld,scopeBusy,onScrollTop}:{
 draft:RegistrationDraft;people:RealPublishedProfile[];
 onPerson:(person:RealPublishedProfile)=>void;saved:ReadonlySet<string>;
 onSave:(id:string)=>void;onMore:()=>void;hasMore:boolean;moreBusy:boolean;
 onEditLocation:()=>void;onExpandWorld:()=>void;scopeBusy:boolean;onScrollTop?:(top:number)=>void
}){
 const [scope,setScope]=useState<Scope>(draft.searchScope==="radius"?"nearby":draft.searchScope);
 const [settings,setSettings]=useState(false);
 const [visible,setVisible]=useState(8);
 const filtered=useMemo(()=>{
  if(scope==="nearby")return people.filter(person=>sameCity(person,draft)||hasNearbyDistance(person));
  if(scope==="city")return people.filter(person=>sameCity(person,draft));
  if(scope==="country")return people.filter(person=>!!draft.countryCode&&person.countryCode===draft.countryCode);
  // Respect the server's ordering across pages; this view only filters.
  return people;
 },[people,scope,draft]);
 const heading=scope==="city"?(draft.city||"Город не выбран"):scope==="country"?
  (draft.country||"Страна не выбрана"):scope==="nearby"?(draft.city||"Рядом с тобой"):"Весь мир";
 const subline=scope==="city"?"Только твой город":
  scope==="country"?"Только твоя страна":scope==="nearby"?"Твой город и окрестности":"Без ограничения по стране";
 const explanation=scope==="city"?"Анкеты из того же города.":
  scope==="country"?"Анкеты из выбранной страны.":scope==="nearby"?"По городу и данным о расстоянии, когда они доступны.":"Опубликованные анкеты из доступной выдачи.";
 const hasArea=scope==="world"||(scope==="country"?!!draft.countryCode:scope==="nearby"?
  !!draft.city||people.some(hasNearbyDistance):!!draft.city&&!!draft.countryCode);
 const countWord=filtered.length%100>=11&&filtered.length%100<=14?"анкет":filtered.length%10===1?"анкета":filtered.length%10>=2&&filtered.length%10<=4?"анкеты":"анкет";
 return <section className="nb-root nb-orchid" aria-label="Рядом · опубликованные анкеты">
  <div className="nb-scroll" onScroll={e=>onScrollTop?.(e.currentTarget.scrollTop)}>
   <div className="nb-orchid-hero">
    <svg className="nb-orchid-map" viewBox="0 0 170 128" fill="none" aria-hidden="true" focusable="false">
     <path d="M-21 100 74 9l68 34 44-27M-2 34l46 54 56 23 84-53M74 139l43-42 6-84M-7 125l39-84L94-7" stroke="#fff" strokeWidth="4"/>
     <path d="m-4 99 42-16 29 1 36-32 31 16 44-18" stroke="#ae86cb" strokeWidth="1.5" strokeDasharray="4 5"/>
     <circle cx="115" cy="59" r="20" fill="#dec4ee"/><circle cx="115" cy="59" r="8" fill="#7950a1"/><circle cx="115" cy="59" r="3" fill="#fff"/>
    </svg>
    <div className="nb-orchid-kicker"><Compass size={14} aria-hidden="true"/> ГЕОГРАФИЯ ЗНАКОМСТВ</div>
    <h2>Кто рядом?</h2>
    <p>Начни со своего города и расширяй поиск, когда захочешь.</p>
    <button className="nb-location" type="button" onClick={()=>setSettings(s=>!s)}
     aria-expanded={settings} aria-label={"Настройки географического поиска: "+heading}>
     <span className="nb-location-icon">{scope==="world"?<Globe2 size={20}/>:<MapPin size={20}/>}</span>
     <span className="nb-location-copy"><strong>{heading}</strong><span>{subline}</span></span>
     <span className="nb-location-edit"><SlidersHorizontal size={17}/></span>
    </button>
   </div>
   {settings&&<div className="real-nearby-scope" role="group" aria-label="Место поиска">
    {([["nearby","Поблизости"],["city","Мой город"],["country","Моя страна"],["world","Весь мир"]] as const).map(([id,label])=>
     <button key={id} type="button" aria-pressed={scope===id} onClick={()=>{
      setScope(id);setVisible(8);setSettings(false);
     }}>{label}</button>)}
    <small>Эта вкладка не запрашивает геопозицию и не показывает точные координаты.</small>
    <button className="nb-orchid-edit-city" type="button" onClick={onEditLocation}><MapPin size={14}/> Изменить город</button>
   </div>}
   <div className="nb-head">
    <div><h3>{scope==="world"?"Со всего мира":scope==="country"?
     "В твоей стране":scope==="city"?"В твоём городе":"Твой город и рядом"}</h3>
     <p>{explanation}</p></div>
    {!!filtered.length&&<span className="nb-count">{filtered.length} {countWord}{hasMore?" загружено":""}</span>}
   </div>
   {scope==="world"&&(draft.searchScope==="city"||draft.searchScope==="country")&&
    <div className="nb-orchid-expand"><span>Основной поиск пока ограничен настройками географии.</span>
     <button type="button" disabled={scopeBusy} onClick={onExpandWorld}>{scopeBusy?"Расширяем…":"Расширить до всего мира"}</button></div>}
   {!hasArea?<div className="nb-empty"><MapPin size={29}/>
    <h3>Выбери место поиска</h3>
    <p>Укажи свой город или страну в анкете либо переключись на поиск по миру.</p>
    <button type="button" onClick={onEditLocation}>Открыть профиль <ArrowRight size={16}/></button>
   </div>:filtered.length===0?<div className="nb-empty"><UsersRound size={30}/>
    <h3>Пока нет анкет</h3>
    <p>{scope==="world"?"Новые анкеты появятся здесь после публикации.":"Попробуй изменить область поиска."}</p>
    {(scope==="city"||scope==="nearby")&&draft.searchScope==="city"&&!hasMore?
     <button type="button" disabled={scopeBusy} onClick={onExpandWorld}>
      {scopeBusy?"Расширяем поиск…":"Искать по всему миру"} <ArrowRight size={16}/></button>:
     <button type="button" onClick={()=>setSettings(true)}>Изменить поиск <ArrowRight size={16}/></button>}
   </div>:<>
    <div className="nb-grid">{filtered.slice(0,visible).map((person,i)=>
     <Tile key={person.id} person={person} draft={draft} saved={saved.has(person.id)}
      onPerson={onPerson} onSave={onSave} priority={i<4}/>)}</div>
    {filtered.length>visible&&<div className="nb-more">
     <button type="button" onClick={()=>setVisible(n=>n+8)}>Показать ещё <ArrowRight size={16}/></button>
    </div>}
   </>}
   {hasMore&&<div className="nb-more"><button type="button" disabled={moreBusy} onClick={onMore}>
    {moreBusy?"Загружаем…":"Загрузить другие анкеты"} <ArrowRight size={16}/></button></div>}
   {filtered.length>0&&<p className="nb-footer">Показаны опубликованные анкеты LUEMI.</p>}
  </div>
 </section>;
}
