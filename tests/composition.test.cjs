const {test}=require('node:test');const assert=require('node:assert/strict');
const {planSynchro,compter,nombreSocles,verifierContenu}=require('../lib/composition.ts');
let n=0;const id=()=>'n'+(++n);
test('nouveau circuit : points chaînés dans l\'ordre du catalogue',()=>{
  const r=planSynchro([],{'Prise triple':2,'Prise double':1,'Bouton-poussoir':1},id);
  assert.deepEqual(r.inserer.map(p=>p.type_point),['Prise double','Prise triple','Prise triple','Bouton-poussoir']);
  assert.deepEqual(r.inserer.map(p=>p.numero),[1,2,3,4]);
  assert.equal(r.inserer[0].alimente_par,null);assert.equal(r.inserer[2].alimente_par,r.inserer[1].id);
  assert.deepEqual(r.supprimer,[]);assert.deepEqual(r.maj,[]);
});
test('retrait par la fin, renumérotation et recâblage',()=>{
  const ex=[{id:'a',numero:1,type_point:'Prise double',alimente_par:null},{id:'b',numero:2,type_point:'Prise double',alimente_par:'a'},{id:'c',numero:3,type_point:'Plafonnier',alimente_par:'b'}];
  const r=planSynchro(ex,{'Prise double':1,'Plafonnier':1},id);
  assert.deepEqual(r.supprimer,['b']);assert.deepEqual(r.maj,[{id:'c',numero:2,alimente_par:'a'}]);assert.deepEqual(r.inserer,[]);
});
test('ajout sans toucher aux points existants',()=>{
  const ex=[{id:'a',numero:1,type_point:'Prise simple',alimente_par:null}];
  const r=planSynchro(ex,{'Prise simple':2},id);
  assert.deepEqual(r.maj,[]);assert.equal(r.inserer.length,1);assert.equal(r.inserer[0].alimente_par,'a');assert.equal(r.inserer[0].numero,2);
});
test('compter et socles',()=>{
  const c=compter([{type_point:'Prise double'},{type_point:'Prise triple',quantite:2},{type_point:'Spot'}]);
  assert.equal(nombreSocles(c),2+6);
});
test('avertissements',()=>{
  assert.match(verifierContenu('Prises',{'Prise triple':3})[0],/9 socles/);
  assert.equal(verifierContenu('Prises',{'Prise double':4}).length,0);
  assert.match(verifierContenu('Éclairage',{'Prise simple':1})[0],/Mixte/);
});
