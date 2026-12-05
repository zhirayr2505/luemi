import type {SVGProps} from "react";

type Glyph = "browse"|"heart"|"chats"|"person"|"location"|"tune"|"spark"|"date"|"note"|"camera";
const drawing:Record<Glyph,React.ReactNode>={
 browse:<><path d="M4 3.5h11.5v14H4z"/><path d="M8.5 20.5H20V7h-1.8"/><path d="M9.8 13.9c-1.8-1-3.1-2-3.1-3.4a1.6 1.6 0 0 1 3.1-.5 1.6 1.6 0 0 1 3.1.5c0 1.4-1.3 2.4-3.1 3.4Z"/></>,
 heart:<path d="M12 20.1C7.2 17 3 13.6 3 8.8A4.4 4.4 0 0 1 12 8a4.4 4.4 0 0 1 9 .8c0 4.8-4.2 8.2-9 11.3Z"/>,
 chats:<><path d="M20.5 10.6c0 4.6-3.8 7.7-8.5 7.7H9.4L4 21l.9-4.7A7.2 7.2 0 0 1 3.5 12C3.5 7 7.2 4 12 4c4.7 0 8.5 2.6 8.5 6.6Z"/><path d="M8 11.5h8"/></>,
 person:<><circle cx="12" cy="7.5" r="3.5"/><path d="M4.5 21v-1.8a6 6 0 0 1 6-6h3a6 6 0 0 1 6 6V21"/></>,
 location:<><path d="M19.5 9.5c0 5-7.5 10.8-7.5 10.8S4.5 14.5 4.5 9.5a7.5 7.5 0 1 1 15 0Z"/><circle cx="12" cy="9.5" r="2.1"/></>,
 tune:<><path d="M4 7h3m5 0h8M4 17h8m5 0h3"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/></>,
 spark:<><path d="M12 3.5 14.2 10l6.3 2-6.3 2.2-2.2 6.3-2.2-6.3L3.5 12l6.3-2z"/><path d="m18.7 3.8 1.5 1.5m0-1.5-1.5 1.5"/></>,
 date:<><rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 4v4m8-4v4M4 11h16m-11 4h2m2 0h2"/></>,
 note:<><path d="M5 4h14v16H5zM8 8h8m-8 4h8m-8 4h4"/></>,
 camera:<><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3"/></>,
};
function GlyphIcon({glyph,...props}:SVGProps<SVGSVGElement>&{glyph:Glyph}){
 return <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{drawing[glyph]}</svg>;
}
export const AfterglowBrowse=(props:SVGProps<SVGSVGElement>)=><GlyphIcon glyph="browse" {...props}/>;
export const AfterglowHeart=(props:SVGProps<SVGSVGElement>)=><GlyphIcon glyph="heart" {...props}/>;
export const AfterglowChats=(props:SVGProps<SVGSVGElement>)=><GlyphIcon glyph="chats" {...props}/>;
export const AfterglowPerson=(props:SVGProps<SVGSVGElement>)=><GlyphIcon glyph="person" {...props}/>;
export const AfterglowTune=(props:SVGProps<SVGSVGElement>)=><GlyphIcon glyph="tune" {...props}/>;
export const AfterglowTabIcon=({id}:{id:string})=><GlyphIcon glyph={id==="feed"?"browse":id==="for-you"?"spark":"location"}/>;
export const AfterglowStageIcon=({id}:{id:string})=><GlyphIcon glyph={id==="identity"?"person":id==="birthday"?"date":id==="location"?"location":id==="intent"?"heart":id==="about"?"note":id==="photos"?"camera":"spark"}/>;
