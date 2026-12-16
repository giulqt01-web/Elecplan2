const {test}=require('node:test');const assert=require('node:assert/strict');const {auditChantier}=require('../lib/chantier-audit.ts');
const b=[{id:'b',nom:'Principal'}],c=[{id:'c',coffret_id:'b',repere:'A',differentiel_id:'d'}],p=[{id:'p',circuit_id:'c',numero:1}],d=[{id:'d',coffret_id:'b'}],plans=[{id:'plan'}];
test('point placé dans le chantier',()=>assert.equal(auditChantier(b,c,p,plans,[{point_id:'p',plan_id:'plan'}],d).alerts.length,0));
test('position étrangère ignorée',()=>assert.equal(auditChantier(b,c,p,plans,[{point_id:'p',plan_id:'other'}],d).places,0));
test('différentiel étranger signalé',()=>assert.ok(auditChantier(b,c,p,plans,[],[{id:'d',coffret_id:'other'}]).alerts.some(a=>a.detail.includes('différentiel'))));
test('chantier vide',()=>assert.equal(auditChantier([],[],[],[],[],[]).alerts.length,2));
