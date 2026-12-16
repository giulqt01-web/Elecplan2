const {test}=require('node:test');const assert=require('node:assert/strict');const {symboleRgie:s}=require('../lib/rgie-symbols.ts');
test('generic outlet does not invent earth or shutters',()=>{assert.equal(s('Prise simple').terre,false);assert.equal(s('Prise simple').enfant,false)});
test('multiple outlet count separate from protection',()=>{assert.equal(s('Prise quadruple').count,4);assert.equal(s('Prise double avec terre et protection enfant').count,2);assert.equal(s('Prise double avec terre et protection enfant').terre,true);assert.equal(s('Prise double avec terre et protection enfant').enfant,true)});
test('water protection and data',()=>{assert.equal(s('Prise étanche').etanche,true);assert.equal(s('Prise data').kind,'data')});
test('lighting and commands',()=>{assert.equal(s('Plafonnier').kind,'lampe');assert.equal(s('Va-et-vient').kind,'vaetvient');assert.equal(s('Bouton-poussoir').kind,'poussoir');assert.equal(s('Autre').kind,'inconnu')});
