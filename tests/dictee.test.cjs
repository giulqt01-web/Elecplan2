const test = require('node:test'), assert = require('node:assert/strict');
let mod; test.before(async () => { mod = await import('../lib/dictee.ts'); });
test('pièces, nombres et appareils dédiés', () => {
  const r = mod.analyserDescription('Séjour 6 prises 2 lumières, cuisine 8 prises 3 spots four lave-vaisselle, wc');
  assert.deepEqual(r.pieces.map(p => [p.nom, p.type, p.prises, p.lumieres]), [['Séjour', 'sejour', 6, 2], ['Cuisine', 'cuisine', 8, 3], ['WC', 'wc', 1, 1]]);
  assert.deepEqual(r.dedies, ['Four', 'Lave-vaisselle']);
});
test('2 chambres => deux pièces numérotées, nombres en lettres', () => {
  const r = mod.analyserDescription('deux chambres quatre prises 1 plafonnier');
  assert.deepEqual(r.pieces.map(p => [p.nom, p.prises, p.lumieres]), [['Chambre 1', 4, 1], ['Chambre 2', 4, 1]]);
});
test('valeurs par défaut signalées, texte vide et inconnu', () => {
  const r = mod.analyserDescription('salle de bain, hall');
  assert.equal(r.pieces.length, 2); assert.ok(r.notes.length >= 2);
  assert.equal(mod.analyserDescription('').pieces.length, 0);
  assert.ok(mod.analyserDescription('blabla').notes[0].includes('Aucune pièce'));
});
test('pièce répétée dans deux segments', () => {
  const r = mod.analyserDescription('chambre 3 prises, chambre 5 prises');
  assert.deepEqual(r.pieces.map(p => [p.nom, p.prises]), [['Chambre 1', 3], ['Chambre 2', 5]]);
});
