const test = require('node:test'); const assert = require('node:assert');
test('modèles et reprise de chantier', async () => {
  const { MODELES, depuisChantier } = await import('../lib/modeles.ts');
  assert.ok(MODELES.length >= 3);
  for (const m of MODELES) { assert.ok(m.pieces.length); for (const p of m.pieces) assert.ok(p.nom && p.prises >= 0 && p.lumieres >= 0); }
  const r = depuisChantier(
    [{ id: 'a', nom: 'Prises 1', type_circuit: 'Prises' }, { id: 'b', nom: 'Éclairage 1', type_circuit: 'Éclairage' }, { id: 'c', nom: 'Four', type_circuit: 'Spécialisé' }],
    [{ circuit_id: 'a', type_point: 'Prise avec terre', piece: 'Séjour' }, { circuit_id: 'a', type_point: 'Prise double', piece: 'Séjour' }, { circuit_id: 'b', type_point: 'Plafonnier', piece: 'Séjour' }, { circuit_id: 'b', type_point: 'Simple allumage', piece: 'Séjour' }, { circuit_id: 'c', type_point: 'Prise avec terre', piece: 'Four' }]);
  assert.deepStrictEqual(r.dedies, ['Four']);
  assert.strictEqual(r.pieces.length, 1);
  assert.deepStrictEqual([r.pieces[0].prises, r.pieces[0].lumieres, r.pieces[0].interrupteurs, r.pieces[0].type], [2, 1, 1, 'sejour']);
});
