// Le contexte URL ne donne aucun droit d’accès : seules les lignes autorisées sont utilisées.
export function initialChantier<T extends {id: string}>(rows: T[], search: string): T | undefined {
  const requested = new URLSearchParams(search).get("chantier");
  return requested ? rows.find(row => row.id === requested) : rows[0];
}
export function chantierHref(path: string, id: string): string {
  return `${path}?${new URLSearchParams({chantier: id}).toString()}`;
}
export function scopeChantiers<T extends {id:string}>(rows:T[],search:string):T[]{const id=new URLSearchParams(search).get('chantier');return id?rows.filter(r=>r.id===id):rows;}
