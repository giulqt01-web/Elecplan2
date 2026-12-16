// Modèle de câblage : un point est alimenté par la protection du circuit (alimente_par = null)
// ou par un autre point du même circuit. Données déclarées uniquement, jamais déduites de l'ordre d'affichage.
export type PointCable = { id: string; circuit_id: string; numero: number; alimente_par?: string | null };
export type Segment = { de: string | null; vers: string; circuit_id: string }; // de = null : depuis le circuit
export type ResultatCablage = {
  segments: Segment[];
  declare: boolean;          // au moins un point chaîné dans le circuit
  anomalies: string[];       // cycles, amont inconnu, amont d'un autre circuit, dérivations multiples
};

export function cablageCircuit(circuitId: string, points: PointCable[]): ResultatCablage {
  const mine = points.filter(p => p.circuit_id === circuitId).sort((a, b) => a.numero - b.numero || a.id.localeCompare(b.id));
  const byId = new Map(mine.map(p => [p.id, p]));
  const anomalies: string[] = [];
  const declare = mine.some(p => !!p.alimente_par);
  const segments: Segment[] = [];
  const bad = new Set<string>();
  for (const p of mine) {
    if (p.alimente_par && !byId.has(p.alimente_par)) { anomalies.push(`Point ${p.numero} : amont introuvable dans ce circuit.`); bad.add(p.id); continue; }
    const seen = new Set<string>([p.id]); let cur = p.alimente_par ? byId.get(p.alimente_par) : undefined;
    while (cur) { if (seen.has(cur.id)) { anomalies.push(`Point ${p.numero} : boucle dans le câblage.`); bad.add(p.id); break; } seen.add(cur.id); cur = cur.alimente_par ? byId.get(cur.alimente_par) : undefined; }
  }
  const children = new Map<string, number>();
  for (const p of mine) if (!bad.has(p.id)) {
    segments.push({ de: p.alimente_par ?? null, vers: p.id, circuit_id: circuitId });
    if (p.alimente_par) children.set(p.alimente_par, (children.get(p.alimente_par) || 0) + 1);
  }
  for (const [id, n] of children) if (n > 1) anomalies.push(`Point ${byId.get(id)!.numero} : ${n} dérivations (boîte de dérivation à représenter).`);
  return { segments, declare, anomalies: [...new Set(anomalies)] };
}
