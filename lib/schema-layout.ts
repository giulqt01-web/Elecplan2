// Layout is derived from declared electrical links, never DIN rail adjacency.
export type Protection = {id:string;parent_id?:string|null;arrivee_generale?:boolean|null;position:number};
export type Depart = {id:string;differentiel_id:string|null;position:number};
export function schemaLayout<D extends Protection,C extends Depart>(ddrs:D[], circuits:C[]) {
 const byId=new Map(ddrs.map(d=>[d.id,d]));
 const valid=(d:D)=>{const seen=new Set<string>();let p:D|undefined=d;while(p){if(seen.has(p.id))return false;seen.add(p.id);if(p.arrivee_generale)return true;if(!p.parent_id)return false;p=byId.get(p.parent_id);}return false;};
 const sorted=<T extends {position:number;id:string}>(xs:T[])=>[...xs].sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id));
 const good=ddrs.filter(valid);const goodIds=new Set(good.map(d=>d.id));
 let column=0;
 function branch(d:D,depth:number):Node<D,C>{const col=column++;const children=sorted(good.filter(x=>x.parent_id===d.id&&!x.arrivee_generale));const leaves=sorted(circuits.filter(c=>c.differentiel_id===d.id)).map(c=>({c,col:column++}));const nodes=children.map(x=>branch(x,depth+1));return {d,col,depth,leaves,nodes,end:column-1};}
 const roots=sorted(good.filter(d=>d.arrivee_generale)).map(d=>branch(d,0));
 return {roots,columns:column,unresolved:ddrs.filter(d=>!goodIds.has(d.id)),orphans:circuits.filter(c=>!c.differentiel_id||!goodIds.has(c.differentiel_id))};
}
export type Node<D,C>={d:D;col:number;depth:number;leaves:{c:C;col:number}[];nodes:Node<D,C>[];end:number};
export function nextReference(refs:string[]):string {const used=new Set(refs.map(r=>r.trim().toUpperCase()));for(let n=1;;n++){let k=n,s='';while(k){k--;s=String.fromCharCode(65+k%26)+s;k=Math.floor(k/26);}if(!used.has(s))return s;}}
