export const couches={electricite:['Prise','Éclairage','Interrupteur'],reseau:['RJ45','Borne Wi-Fi','Baie'],camera:['Caméra IP','NVR'],alarme:['Détecteur','Contact','Sirène','Centrale'],domotique:['Capteur','Actionneur','Commande'],acces:['Lecteur','Gâche','Interphone']} as const;
export type Couche=keyof typeof couches;
export type Equipement={id:string;plan_id:string;couche:Couche;type:string;x:number;y:number;etat:'prevu'|'execute';repere:number};
export function visibles(items:Equipement[],plan:string,active:Couche[]){return items.filter(i=>i.plan_id===plan&&active.includes(i.couche));}
export function coordonnee(n:number){return Number.isFinite(n)&&n>=0&&n<=100;}
