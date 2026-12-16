export function pointReference(repere: string | undefined, numero: number): string {
  return `${repere || '?'}${numero}`;
}
export function placementSummary(points: readonly {id:string}[], positions: readonly {point_id:string;plan_id:string}[], planId: string) {
  const ids = new Set(points.map(p=>p.id));
  const placed = new Set(positions.filter(p=>ids.has(p.point_id)).map(p=>p.point_id));
  const here = new Set(positions.filter(p=>p.plan_id===planId && ids.has(p.point_id)).map(p=>p.point_id));
  return {total:ids.size, placed:placed.size, here:here.size, missing:points.filter(p=>!placed.has(p.id)).map(p=>p.id)};
}
