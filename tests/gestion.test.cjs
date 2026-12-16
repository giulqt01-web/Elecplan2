const {test}=require('node:test');const assert=require('node:assert/strict');const {marge,conflit,interventionValide}=require('../lib/gestion.ts');
test('marge brute',()=>{assert.equal(marge(15,10,3),15);assert.equal(marge(5,10,2),-10);assert.equal(marge(5,-1,2),null)});
test('chevauchement',()=>{assert.equal(conflit({debut:'09:00',fin:'10:00'},{debut:'10:00',fin:'11:00'}),false);assert.equal(conflit({debut:'09:00',fin:'10:00'},{debut:'09:30',fin:'11:00'}),true)});
test('intervention valide',()=>{assert.equal(interventionValide('Test','2026-12-02T09:00','2026-12-02T10:00'),true);assert.equal(interventionValide('Test','2026-12-02T10:00','2026-12-02T09:00'),false)});
