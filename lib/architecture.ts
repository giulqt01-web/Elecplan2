export type Point={x:number;y:number};
export type Mur={a:Point;b:Point;epaisseur:number};
export type Ouverture={mur:number;t:number;largeur:number;type:'porte'|'fenetre';sens?:0|1|2|3};
export type Architecture={murs:Mur[];ouvertures:Ouverture[]};
export const vide=():Architecture=>({murs:[],ouvertures:[]});
export const longueur=(m:Mur)=>Math.hypot(m.b.x-m.a.x,m.b.y-m.a.y);
export function accroche(p:Point){return {x:Math.round(p.x/10)*10,y:Math.round(p.y/10)*10};}
export function projection(p:Point,m:Mur){const dx=m.b.x-m.a.x,dy=m.b.y-m.a.y;const t=Math.max(0,Math.min(1,((p.x-m.a.x)*dx+(p.y-m.a.y)*dy)/(dx*dx+dy*dy||1)));return {t,d:Math.hypot(p.x-m.a.x-t*dx,p.y-m.a.y-t*dy)};}
export function ouverture(a:Architecture,p:Point,type:Ouverture['type'],largeur:number):Ouverture|null{const choix=a.murs.map((m,i)=>({...projection(p,m),mur:i})).sort((a,b)=>a.d-b.d)[0];if(!choix||choix.d>25||!Number.isFinite(largeur)||largeur<=0)return null;const l=longueur(a.murs[choix.mur]);const demi=largeur/l/2;if(choix.t<demi||choix.t>1-demi||a.ouvertures.some(o=>o.mur===choix.mur&&Math.abs(o.t-choix.t)<(o.largeur+largeur)/l/2))return null;return {mur:choix.mur,t:choix.t,type,largeur};}
