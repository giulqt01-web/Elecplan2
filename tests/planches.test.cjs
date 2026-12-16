const {test}=require('node:test');const assert=require('node:assert/strict');
const {decouperPlanches}=require('../lib/planches.ts');
const g={id:'g',arrivee_generale:true,position:1};
const d=(id,pos)=>({id,parent_id:'g',position:pos});
const cs=(did,n,from=0)=>Array.from({length:n},(_,i)=>({id:did+i,differentiel_id:did,position:from+i}));
test('petit schéma : une seule planche',()=>{const r=decouperPlanches([g,d('a',2)],cs('a',5));assert.equal(r.length,1);});
test('18 circuits en 8+8+2 : 2 planches, jamais un différentiel coupé',()=>{
  const r=decouperPlanches([g,d('a',2),d('b',3),d('c',4)],[...cs('a',8),...cs('b',8),...cs('c',2)],10);
  assert.equal(r.length,2);assert.deepEqual(r.map(p=>p.circuits.length),[8,10]);assert.ok(r.every(p=>p.ddrs[0].id==='g'));});
test('groupes regroupés tant que ça tient',()=>{
  const r=decouperPlanches([g,d('a',2),d('b',3),d('c',4)],[...cs('a',4),...cs('b',4),...cs('c',4)],10);
  assert.deepEqual(r.map(p=>p.circuits.length),[8,4]);});
test('structure non standard : pas de découpe',()=>{const r=decouperPlanches([{id:'x',position:1},{id:'y',position:2}],cs('x',20));assert.equal(r.length,1);});
