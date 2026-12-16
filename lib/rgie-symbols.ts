// SPF Économie, Livre 1, tableau 2.23, sections E/F/G, planche Symboles-fr.pdf pp. 43–45.
// Ne pas inférer terre ou protection enfant à partir d'une fiche générique.
export function symboleRgie(type:string) {
 const t=type.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
 if(t.startsWith('prise') && !/data|rj45/.test(t)) return {kind:'prise',count:t.includes('quadruple')?4:t.includes('triple')?3:t.includes('double')?2:1,terre:/terre/.test(t),enfant:/enfant/.test(t),etanche:/etanche/.test(t)} as const;
 const kind = ({'plafonnier':'lampe','spot':'lampe','eclairage exterieur':'lampe','eclairage':'lampe','applique':'applique','simple allumage':'inter','interrupteur':'inter','double allumage':'double','va-et-vient':'vaetvient','permutateur':'permutateur','bouton-poussoir':'poussoir','prise data':'data','rj45':'data','sonnette':'sonnette','domotique':'domotique','detecteur de mouvement':'detecteur'} as Record<string,string>)[t] || 'inconnu';
 return {kind,count:1,terre:false,enfant:false,etanche:false};
}
