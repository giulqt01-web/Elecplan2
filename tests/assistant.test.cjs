const {test}=require('node:test');const assert=require('node:assert/strict');
// Node strip-types requires explicit extension for relative imports; test via transpiled modules separately.
const {verifierCalibre}=require('../lib/rgie.ts');
test('profil inconnu ne produit pas de verdict positif',()=>assert.equal(verifierCalibre({section:2.5,calibre:20},'inconnu').etat,'manuel'));
