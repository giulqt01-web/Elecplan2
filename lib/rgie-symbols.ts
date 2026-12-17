// SPF Économie, Livre 1, tableau 2.23, sections E/F/G, planche Symboles-fr.pdf pp. 43–45.
// Ne pas inférer terre ou protection enfant à partir d'une fiche générique.
export function symboleRgie(type:string) {
 const t=type.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
 if(t.startsWith('prise') && !/data|rj45/.test(t)) return {kind:'prise',count:t.includes('quadruple')?4:t.includes('triple')?3:t.includes('double')?2:1,terre:/terre/.test(t),enfant:/enfant/.test(t),etanche:/etanche/.test(t)} as const;
 const kind = ({'plafonnier':'lampe','spot':'lampe','eclairage exterieur':'lampe','eclairage':'lampe','applique':'applique','simple allumage':'inter','interrupteur':'inter','double allumage':'double','va-et-vient':'vaetvient','permutateur':'permutateur','bouton-poussoir':'poussoir','prise data':'data','rj45':'data','sonnette':'sonnette','domotique':'domotique','detecteur de mouvement':'detecteur'} as Record<string,string>)[t] || 'inconnu';
 return {kind,count:1,terre:false,enfant:false,etanche:false};
}

const MOTS_MULTI = ['', 'simple', 'double', 'triple', 'quadruple'];
/** Nom de la prise avec une prise de plus (delta=1) ou de moins (delta=-1) ; null si impossible (pas une prise, min 1, max 4). */
export function changerMultiplicite(type: string, delta: number): string | null {
 const s = symboleRgie(type);
 if (s.kind !== 'prise') return null;
 const n = s.count + delta;
 if (n < 1 || n > 4) return null;
 const reste = type.trim().replace(/^prise\s*/i, '').replace(/\b(simple|double|triple|quadruple)\b\s*/i, '').trim();
 const mot = n === 1 ? (reste ? '' : 'simple') : MOTS_MULTI[n];
 return ['Prise', mot, reste].filter(Boolean).join(' ');
}
