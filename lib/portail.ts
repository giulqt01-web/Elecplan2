export function lienPaiement(value:string){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&['payment-links.mollie.com','pay.mollie.com','buy.stripe.com','checkout.stripe.com'].includes(u.hostname)?u.href:null;}catch{return null;}}
export function verifierAcceptation(nom:string,accord:boolean){return accord&&nom.trim().length>=2&&nom.trim().length<=150;}
export function verifierPeppol(bce:string){const s=bce.replace(/[ .-]/g,'');return /^\d{10}$/.test(s)&&97-Number(s.slice(0,8))%97===Number(s.slice(8));}
