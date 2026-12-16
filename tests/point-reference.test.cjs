const {test}=require('node:test');const assert=require('node:assert/strict');const {pointReference,placementSummary}=require('../lib/point-reference.ts');
test('same reference',()=>assert.equal(pointReference('A',12),'A12'));
test('unknown circuit',()=>assert.equal(pointReference(undefined,2),'?2'));
test('placement across floors',()=>assert.deepEqual(placementSummary([{id:'a'},{id:'b'},{id:'c'}],[{point_id:'a',plan_id:'1'},{point_id:'b',plan_id:'2'}],'1'),{total:3,placed:2,here:1,missing:['c']}));
test('duplicate and foreign positions',()=>assert.deepEqual(placementSummary([{id:'a'}],[{point_id:'a',plan_id:'1'},{point_id:'a',plan_id:'1'},{point_id:'x',plan_id:'1'}],'1'),{total:1,placed:1,here:1,missing:[]}));
