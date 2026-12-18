import type {ReactNode} from 'react';
import {GlypheRgie} from '../shared/SymboleRgie';
import {schemaLayout, type Node, type Protection, type Depart} from '@/lib/schema-layout';
import {cablageCircuit} from '@/lib/installation-model';
import {symboleRgie} from '@/lib/rgie-symbols';
type D=Protection & {nom:string;calibre:number;sensibilite:number;poles:number;type:string};
type C=Depart & {repere:string;nom:string;calibre:number;poles:number;courbe:string;type_cable:string;section:number;nombre_conducteurs:number};
type P={id:string;circuit_id:string;numero:number;type_point:string;quantite:number;alimente_par?:string|null};
export type Cartouche={adresse?:string;installateur?:string;alimentation?:string;planche?:string};
const trunc=(s:string|null|undefined,n:number)=>{const t=(s??'').trim();return t.length>n?t.slice(0,n-1)+'…':t;};
const virg=(n:number)=>String(n).replace('.',',');
const INK='#111827';
// Présentation « planche » : jeu de barres épais, circuits verticaux, textes tournés, cadre et cartouche.
export type Selection={type:'circuit'|'ddr';id:string}|null;
export default function Schema({ddrs,circuits,points,drop,cartouche={},detail=true,selection=null,onSelect,onAjouter,onMultiplier,renderViewport}:{ddrs:D[];circuits:C[];points:P[];drop?:(id:string,type:string)=>void;cartouche?:Cartouche;detail?:boolean;selection?:Selection;onSelect?:(s:Selection)=>void;onAjouter?:(circuitId:string)=>void;onMultiplier?:(pointId:string,delta:1|-1)=>void;renderViewport?:(svg:ReactNode,w:number,h:number)=>ReactNode}){
 const layout=schemaLayout(ddrs,circuits);const stride=detail?150:120;const STEP=50;const x=(col:number)=>120+col*stride;
 const items=(id:string)=>points.filter(p=>p.circuit_id===id).sort((a,b)=>a.numero-b.numero);
 const wires=new Map(circuits.map(c=>[c.id,cablageCircuit(c.id,points)]));
 const chained=(cid:string,ps:P[],i:number)=>!!wires.get(cid)?.declare&&(ps[i].alimente_par??null)===(i===0?null:ps[i-1].id);
 const nonLineaire=circuits.flatMap(c=>{const ps=items(c.id);return wires.get(c.id)?.declare?ps.filter((p,i)=>!chained(c.id,ps,i)).map(p=>`${c.repere}${p.numero}`):[]});
 const anomalies=circuits.flatMap(c=>(wires.get(c.id)?.anomalies||[]).map(a=>`${c.repere} : ${a}`));
 const nmax=Math.max(1,...circuits.map(c=>items(c.id).length));
 const plusLong=Math.max(0,...circuits.map(c=>trunc(c.nom,28).length));
 const top=252+nmax*STEP+Math.max(0,Math.ceil(plusLong*7.4-168));                       // repère vertical des disjoncteurs de circuit
 const bus=(d:number)=>top+110+(maxDepth-d)*100;
 function depth(n:Node<D,C>):number{return Math.max(n.depth,...n.nodes.map(depth));}
 const maxDepth=Math.max(0,...layout.roots.map(depth));
 const W=Math.max(700,x(Math.max(0,layout.columns-1))+130);const contentBottom=bus(0)+125;const H=contentBottom+125;
 function leaf(c:C,col:number,y:number){
  const xx=x(col),ps=items(c.id),first=top-52,yLast=first-Math.max(0,ps.length-1)*STEP;
  return <g key={c.id} onDragOver={e=>{if(e.dataTransfer.types.includes('application/elecplan-equipement'))e.preventDefault();}} onDrop={e=>{e.preventDefault();drop?.(c.id,e.dataTransfer.getData('application/elecplan-equipement'));}}>
   <rect x={xx-26} y={20} width={stride-14} height={y-20} fill="transparent" className={`${selection?.id===c.id?'fill-amber-200/60':'hover:fill-blue-50/40'} print:fill-transparent ${onSelect?'cursor-pointer':''}`} onClick={()=>onSelect?.({type:'circuit',id:c.id})}/>
   <g stroke={INK} fill="none" strokeWidth="1.6"><path d={`M${xx} ${y}V${top+65} M${xx} ${top+30}V${top-6}`}/><rect x={xx-9} y={top+30} width="18" height="35" fill="white" stroke="none"/><path d={`M${xx-8} ${top+62}l14 -27`}/><circle cx={xx} cy={y} r="3" fill={INK}/></g>
   <g fill={INK} fontSize="11">
    <text x={xx-24} y={top+64} fontSize="15" fontWeight="bold">{c.repere}</text>
    <text transform={`translate(${xx+16} ${top+66}) rotate(-90)`}>{c.poles}P - {c.courbe}{c.calibre}A</text>
    <text transform={`translate(${xx-7} ${top+22}) rotate(-90)`} fontSize="10">{trunc(c.type_cable,8)||'Câble ?'} {c.nombre_conducteurs}x{virg(c.section)}</text>
    <text transform={`translate(${xx-6} ${yLast-(onAjouter?54:30)}) rotate(-90)`} fontSize="13" fontWeight="bold">{trunc(c.nom,28)}</text>
   </g>
   {onAjouter&&<g className="cursor-pointer print:hidden" role="button" aria-label={`Ajouter un élément au circuit ${c.repere}`} onClick={()=>onAjouter(c.id)}><circle cx={xx} cy={yLast-30} r="11" fill="white" stroke="#64748b" strokeWidth="1.4"/><path d={`M${xx-5} ${yLast-30}H${xx+5}M${xx} ${yLast-35}V${yLast-25}`} stroke="#334155" strokeWidth="1.8" strokeLinecap="round"/></g>}
   {ps.map((p,i)=>{const yy=first-i*STEP;return <g key={p.id} transform={`translate(${xx} ${yy})`} color={INK}>
    {chained(c.id,ps,i)?<path d={`M0 ${i===0?top-6-yy:STEP}V0`} stroke={INK} strokeWidth="1.6" fill="none"/>:<path d={`M0 ${i===0?top-6-yy:26}V-26`} stroke="#64748b" strokeDasharray="3 4" fill="none"/>}
    <GlypheRgie type={p.type_point} vertical/>
    {onMultiplier&&(()=>{const sy=symboleRgie(p.type_point);const prise=sy.kind==='prise';const bx=prise?7+(sy.count-1)*16+14:24;
     const bouton=(cx:number,signe:'+'|'−',delta:1|-1,suppr:boolean)=><g key={signe} className="cursor-pointer print:hidden" role="button" aria-label={signe==='+'?'Ajouter une prise à côté':suppr?'Supprimer ce point':'Retirer une prise à côté'} onClick={()=>onMultiplier(p.id,delta)}><circle cx={cx} cy={0} r="8" fill="white" stroke={suppr?'#dc2626':'#94a3b8'} strokeWidth="1.2"/><path d={signe==='+'?`M${cx-4} 0H${cx+4}M${cx} -4V4`:`M${cx-4} 0H${cx+4}`} stroke={suppr?'#b91c1c':'#334155'} strokeWidth="1.6" strokeLinecap="round"/></g>;
     if(!prise)return bouton(bx,'−',-1,true);
     return <>{sy.count<4&&bouton(bx,'+',1,false)}{bouton(bx+(sy.count<4?20:0),'−',-1,sy.count===1)}</>;})()}
    <text x={-17} y={4} textAnchor="end" fontSize="11" fill={INK}>{p.numero}</text>
    {detail&&<><text x={17+(symboleRgie(p.type_point).count-1)*16+(onMultiplier?(symboleRgie(p.type_point).kind==='prise'?44:24):0)} y={-2} fontSize="11" fontWeight="bold" fill={INK}>{c.repere}{p.numero}</text><text x={17+(symboleRgie(p.type_point).count-1)*16+(onMultiplier?(symboleRgie(p.type_point).kind==='prise'?44:24):0)} y={11} fontSize="9" fill="#475569">{trunc(p.type_point,18)}{p.quantite>1?` ×${p.quantite}`:''}</text></>}
   </g>})}
  </g>;}
 function branch(n:Node<D,C>,parentY?:number){
  const xx=x(n.col),y=bus(n.depth),root=parentY===undefined,bx=root?xx-60:xx;const end=Math.max(n.col,...n.leaves.map(l=>l.col),...n.nodes.map(k=>k.col));
  return <g key={n.d.id}>
   <g stroke={INK} fill="none" strokeWidth="1.8"><path d={`M${xx} ${parentY??y+86}V${y+52} M${xx} ${y+12}V${y}`}/><rect x={xx-13} y={y+12} width="26" height="40" fill="white"/><path d={`M${xx-8} ${y+44}l16 -24`}/>{!root&&<circle cx={xx} cy={parentY} r="3" fill={INK}/>}</g>
   <path d={`M${bx} ${y}H${x(end)+34}`} stroke={INK} strokeWidth="3.6" fill="none"/>
   {root&&<g stroke={INK} fill="none" strokeWidth="1.8"><path d={`M${bx} ${y}V${y+20} M${bx-9} ${y+20}H${bx+9} M${bx-9} ${y+27}H${bx+9} M${bx} ${y+27}V${y+40} M${bx-10} ${y+40}H${bx+10} M${bx-6} ${y+45}H${bx+6} M${bx-2} ${y+50}H${bx+2}`}/></g>}
   {onSelect&&<rect x={xx-16} y={y+6} width={200} height={72} rx="6" fill="transparent" className={`${selection?.id===n.d.id?'fill-amber-200/60':'hover:fill-blue-50/40'} print:fill-transparent cursor-pointer`} onClick={()=>onSelect({type:'ddr',id:n.d.id})}/>}
   <g fontSize="12" fill={INK} pointerEvents="none"><text x={xx+18} y={y+26} fontWeight="bold">{trunc(n.d.nom,24)}</text><text x={xx+18} y={y+41}>{n.d.poles}P - {n.d.calibre}A</text><text x={xx+18} y={y+56}>Type {n.d.type} - Δ{n.d.sensibilite}mA</text>{root&&<text x={xx+18} y={y+99} fontSize="11" fill="#475569">Arrivée générale</text>}</g>
   {n.leaves.map(l=>leaf(l.c,l.col,y))}{n.nodes.map(k=>branch(k,y))}
  </g>;}
 const cw=560,ch=112,cx=W-10-cw,cy=H-10-ch;
 const cell=(x0:number,w:number,titre:string,lignes:(string|undefined)[])=><g>
  <rect x={x0} y={cy} width={w} height={ch} fill="none" stroke={INK} strokeWidth="1.2"/><text x={x0+6} y={cy+14} fontSize="9" fill="#475569">{titre}</text>
  {lignes.filter(Boolean).flatMap(l=>{const max=Math.floor(w/6.2),out:string[]=[];let cur='';for(const mot of String(l).split(' ')){if(cur&&(cur+' '+mot).length>max){out.push(cur);cur=mot}else cur=cur?cur+' '+mot:mot}if(cur)out.push(cur);return out}).slice(0,5).map((l,i)=><text key={i} x={x0+6} y={cy+32+i*15} fontSize="11" fill={INK}>{trunc(l,Math.floor(w/6.2))}</text>)}</g>;
 const svg=<svg role="img" aria-label="Schéma unifilaire : circuits, protections et points" viewBox={`0 0 ${W} ${H}`} style={{minWidth:W,color:INK,...(renderViewport?{width:W,height:H,maxWidth:'none'}:{})}} className={`${renderViewport?'':'w-full '}bg-white ep-auto-schema`} fontFamily="Arial, Helvetica, sans-serif">
  <rect x="8" y="8" width={W-16} height={H-16} fill="none" stroke={INK} strokeWidth="2"/>
  {layout.roots.map(n=>branch(n))}
  <rect x={cx} y={cy} width={cw} height={ch} fill="white" stroke={INK} strokeWidth="2"/>
  {cell(cx,250,"Adresse de l'installation électrique",[cartouche.adresse||'Adresse non renseignée','Schéma non validé pour contrôle','(symboles à valider)'])}
  {cell(cx+250,200,"Installateur",[cartouche.installateur||'Non renseigné'])}
  {cell(cx+450,110,"Planche",[cartouche.planche||'p. 1/1','Schéma unifilaire',cartouche.alimentation])}
 </svg>;
 return <>{renderViewport?renderViewport(svg,W,H):<div className="overflow-x-auto print:overflow-visible">{svg}</div>}{anomalies.length>0&&<ul className="text-red-700 list-disc pl-5">{anomalies.map(a=><li key={a}>{a}</li>)}</ul>}{nonLineaire.length>0&&<p className="text-amber-800 text-sm">Chaînage non linéaire ou absent (affiché en pointillés) : {nonLineaire.join(', ')}.</p>}{layout.unresolved.length>0&&<p className="text-red-700">Différentiels sans arrivée générale ni amont déclarés : {layout.unresolved.map(d=>d.nom).join(', ')}</p>}{layout.orphans.length>0&&<p className="text-red-700">Circuits sans amont résolu : {layout.orphans.map(c=>c.repere).join(', ')}</p>}<p className="text-xs text-slate-600">Traits continus : raccordements des protections et chaînage des points déclarés. Pointillés : points sans chaînage déclaré, câblage non déduit. Symboles E/F/G redessinés ; protections et autres symboles à valider.</p></>;
}
