// Découpe un schéma trop large en plusieurs planches : chaque planche garde l'arrivée générale (racine)
// et un groupe de différentiels enfants avec leurs circuits (jamais un différentiel coupé en deux).
export type DdrP = { id: string; parent_id?: string | null; arrivee_generale?: boolean | null; position: number };
export type CircuitP = { id: string; differentiel_id: string | null; position: number };
export function decouperPlanches<D extends DdrP, C extends CircuitP>(ddrs: D[], circuits: C[], maxCircuits = 10): { ddrs: D[]; circuits: C[] }[] {
  const tout = [{ ddrs, circuits }];
  if (circuits.length <= maxCircuits) return tout;
  const racines = ddrs.filter(d => d.arrivee_generale);
  if (racines.length !== 1) return tout; // structure non standard : on ne découpe pas
  const racine = racines[0];
  const enfants = ddrs.filter(d => d.parent_id === racine.id && !d.arrivee_generale).sort((a, b) => a.position - b.position);
  if (enfants.length < 2) return tout;
  // descendants d'un enfant direct
  const descendants = (id: string): D[] => { const f = ddrs.filter(d => d.parent_id === id); return f.flatMap(x => [x, ...descendants(x.id)]); };
  const groupes = enfants.map(e => { const ds = [e, ...descendants(e.id)]; const ids = new Set(ds.map(d => d.id)); return { ds, cs: circuits.filter(c => c.differentiel_id && ids.has(c.differentiel_id)) }; });
  const propres = circuits.filter(c => c.differentiel_id === racine.id); // circuits directement sur la racine
  const planches: { ddrs: D[]; circuits: C[] }[] = [];
  let cur: { ds: D[]; cs: C[] } = { ds: [], cs: [...propres] };
  for (const g of groupes) {
    if (cur.ds.length && cur.cs.length + g.cs.length > maxCircuits) { planches.push({ ddrs: [racine, ...cur.ds], circuits: cur.cs }); cur = { ds: [], cs: [] }; }
    cur.ds.push(...g.ds); cur.cs.push(...g.cs);
  }
  if (cur.ds.length) planches.push({ ddrs: [racine, ...cur.ds], circuits: cur.cs });
  return planches.length > 1 ? planches : tout;
}
