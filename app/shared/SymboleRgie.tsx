import {symboleRgie} from '@/lib/rgie-symbols';
export function GlypheRgie({type,vertical=false}:{type:string;vertical?:boolean}){
 const s=symboleRgie(type);
 return <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
 {s.kind==='prise'?<g transform={vertical?'rotate(180)':undefined}>
 {vertical?<path d="M0 -10V-2"/>:<path d="M-16 -10H0V-2"/>}
 {Array.from({length:s.count},(_,i)=><g key={i} transform={`translate(${(vertical?-16:16)*i} 0)`}>
 <path d="M-7 5 A7 7 0 0 1 7 5"/>{s.terre&&<path d="M-8 -2H8"/>}{s.enfant&&<path d="M-10 5H-7M7 5H10"/>}{i>0&&<path d={vertical?"M0 -2H16":"M-16 -2H0"}/>}</g>)}
 {s.etanche&&<text x="10" y="12" transform={vertical?"rotate(180 10 12)":undefined} fill="currentColor" stroke="none" fontSize="9">h</text>}</g>:
 s.kind==='lampe'?<path d="M-7 -7L7 7M7 -7L-7 7"/>:
 s.kind==='applique'?<path d="M-9 -7L5 7M5 -7L-9 7M10 -12V12"/>:
 s.kind==='poussoir'?<><circle r="10"/><circle r="3"/></>:
 ['inter','double','vaetvient','permutateur'].includes(s.kind)?<><circle r="6"/>{((s.kind==='inter'?[[1,-1,false]]:s.kind==='double'?[[1,-1,true],[-1,-1,true]]:s.kind==='vaetvient'?[[1,-1,true],[-1,1,true]]:[[1,-1,true],[-1,-1,true],[1,1,true],[-1,1,true]]) as [number,number,boolean][]).map(([sx,sy,hook],i)=>{const e=[0.45*sx*23,0.89*sy*23];return <path key={i} d={`M${0.45*sx*6} ${0.89*sy*6}L${e[0]} ${e[1]}${hook?`M${e[0]-2.7*sx} ${e[1]+1.3*sy}L${e[0]+3.6*sx} ${e[1]-1.8*sy}`:''}`}/>})}</>:
 ['sonnette','domotique','detecteur'].includes(s.kind)?<><rect x="-11" y="-9" width="22" height="18"/><text x="0" y="4" textAnchor="middle" fill="currentColor" stroke="none" fontSize="9">{s.kind==='sonnette'?'SON':s.kind==='domotique'?'DOM':'DET'}</text></>:
 s.kind==='data'?<path d="M-12 0H0M10 -9H0V9H10"/>:<><rect x="-9" y="-9" width="18" height="18"/><text x="0" y="4" textAnchor="middle" fill="currentColor" stroke="none" fontSize="11">?</text></>}
 </g>;
}
export default function SymboleRgie({type,rotation=0}:{type:string;rotation?:number}){const w=46+16*(symboleRgie(type).count-1);return <svg width={32*w/46} height="32" viewBox={`-23 -23 ${w} 46`} style={{transform:`rotate(${rotation}deg)`}} aria-label={type}><GlypheRgie type={type}/></svg>}
