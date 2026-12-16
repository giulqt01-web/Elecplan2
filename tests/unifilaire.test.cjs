const {test}=require('node:test');const assert=require('node:assert/strict');const {inspectUnifilaire:f}=require('../lib/unifilaire-check.ts');
const d={id:'d',nom:'D',arrivee_generale:true};const c={id:'c',repere:'A',differentiel_id:'d',calibre:16,section:2.5,nombre_conducteurs:3,type_cable:'XVB'};const p={id:'p',circuit_id:'c',numero:1,quantite:1,type_point:'Prise'};
test('complete data',()=>assert.deepEqual(f([d],[c],[p]).warnings,[]));
test('missing differential and points',()=>assert.equal(f([],[c],[]).warnings.length,2));
test('cycle',()=>assert.match(f([{...d,parent_id:'d'}],[],[]).warnings[0],/boucle/));
test('duplicate point',()=>assert.match(f([d],[c],[p,{...p,id:'q'}]).warnings[0],/répété/));
test('invalid cable',()=>assert.match(f([d],[{...c,section:0}],[p]).warnings[0],/incomplètes/));
test('différentiel sans amont ni arrivée générale signalé',()=>assert.match(f([{id:'d',nom:'D'}],[],[]).warnings[0],/amont non renseigné/));
