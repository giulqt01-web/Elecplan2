export function marge(vente:number,achat:number,quantite:number){if(![vente,achat,quantite].every(n=>Number.isFinite(n)&&n>=0))return null;return Math.round((vente-achat)*quantite*100)/100;}
export function conflit(a:{debut:string;fin:string},b:{debut:string;fin:string}){return a.debut<b.fin&&b.debut<a.fin;}
export function interventionValide(titre:string,debut:string,fin:string){return !!titre.trim()&&Number.isFinite(Date.parse(debut))&&Number.isFinite(Date.parse(fin))&&debut<fin;}
