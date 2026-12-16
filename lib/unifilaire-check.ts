// Data integrity checks only; not a regulatory assessment.
type DDR = {id:string; nom:string; parent_id?:string|null; arrivee_generale?:boolean|null};
type Circuit = {id:string; repere:string; differentiel_id:string|null; calibre:number; section:number; nombre_conducteurs:number; type_cable:string};
type Point = {id:string; circuit_id:string; numero:number; quantite:number; type_point:string};
export function inspectUnifilaire(ddrs:DDR[], circuits:Circuit[], points:Point[]) {
 const warnings:string[]=[];
 const byId=new Map(ddrs.map(d=>[d.id,d]));
 const refs=new Set<string>();
 for(const d of ddrs){
  if(!d.parent_id&&!d.arrivee_generale) warnings.push(`Différentiel ${d.nom} : amont non renseigné (ni arrivée générale, ni différentiel amont).`);
  const seen=new Set<string>(); let current:DDR|undefined=d;
  while(current){if(seen.has(current.id)){warnings.push(`Différentiel ${d.nom} : boucle dans les raccordements déclarés.`);break;} seen.add(current.id); const parent:string|null|undefined=current.parent_id; if(parent&&!byId.has(parent)){warnings.push(`Différentiel ${d.nom} : amont introuvable.`);break;} current=parent?byId.get(parent):undefined;}
 }
 for(const c of circuits){
  const ref=c.repere?.trim().toUpperCase()||'';
  if(!ref||refs.has(ref)) warnings.push(`Circuit ${c.repere||'sans repère'} : repère absent ou répété.`); refs.add(ref);
  if(!c.differentiel_id||!byId.has(c.differentiel_id)) warnings.push(`Circuit ${ref} : différentiel non identifié.`);
  if(![c.calibre,c.section,c.nombre_conducteurs].every(v=>Number.isFinite(v)&&v>0)||!c.type_cable?.trim()) warnings.push(`Circuit ${ref} : caractéristiques électriques incomplètes ou invalides.`);
  const items=points.filter(p=>p.circuit_id===c.id); const nums=new Set<number>();
  if(!items.length) warnings.push(`Circuit ${ref} : aucun point renseigné.`);
  for(const p of items){if(!Number.isInteger(p.numero)||p.numero<1||nums.has(p.numero)) warnings.push(`Circuit ${ref} : numéro de point invalide ou répété (${p.numero}).`); nums.add(p.numero); if(!Number.isInteger(p.quantite)||p.quantite<1||!p.type_point?.trim()) warnings.push(`Point ${ref}${p.numero} : fiche incomplète ou quantité invalide.`);}
 }
 return {warnings:[...new Set(warnings)], circuits:circuits.length, differentiels:ddrs.length, fiches:points.length};
}
