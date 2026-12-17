const {test}=require('node:test');const assert=require('node:assert/strict');const {symboleRgie:s}=require('../lib/rgie-symbols.ts');
test('generic outlet does not invent earth or shutters',()=>{assert.equal(s('Prise simple').terre,false);assert.equal(s('Prise simple').enfant,false)});
test('multiple outlet count separate from protection',()=>{assert.equal(s('Prise quadruple').count,4);assert.equal(s('Prise double avec terre et protection enfant').count,2);assert.equal(s('Prise double avec terre et protection enfant').terre,true);assert.equal(s('Prise double avec terre et protection enfant').enfant,true)});
test('water protection and data',()=>{assert.equal(s('Prise étanche').etanche,true);assert.equal(s('Prise data').kind,'data')});
test('lighting and commands',()=>{assert.equal(s('Plafonnier').kind,'lampe');assert.equal(s('Va-et-vient').kind,'vaetvient');assert.equal(s('Bouton-poussoir').kind,'poussoir');assert.equal(s('Autre').kind,'inconnu')});
const {changerMultiplicite:cm}=require('../lib/rgie-symbols.ts');
test('multiplicité des prises',()=>{
 assert.equal(cm('Prise simple',1),'Prise double');assert.equal(cm('Prise double',1),'Prise triple');assert.equal(cm('Prise triple',1),'Prise quadruple');assert.equal(cm('Prise quadruple',1),null);
 assert.equal(cm('Prise double',-1),'Prise simple');assert.equal(cm('Prise simple',-1),null);
 assert.equal(cm('Prise avec terre',1),'Prise double avec terre');assert.equal(cm('Prise double avec terre et protection enfant',1),'Prise triple avec terre et protection enfant');assert.equal(cm('Prise double avec terre',-1),'Prise avec terre');
 assert.equal(cm('Prise étanche',1),'Prise double étanche');assert.equal(cm('Plafonnier',1),null);assert.equal(cm('Prise data',1),null);
});
