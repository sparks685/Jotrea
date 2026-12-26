import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('./Scorecard.html',import.meta.url),'utf8');
const score=runInNewContext(html.split('<script>')[1].split('const cards=')[0]+';decision');
const plan=['2026-09-01','2026-09-21',1000,2,3];
test('small samples and missing data cannot select B',()=>{
 assert.match(score([...plan,4,20,7,22]),/low volume/);
 assert.match(score([...plan,200,1000,400,1000]),/retention unresolved/);
 assert.throws(()=>score([...plan,12,1,3,5]));
});
test('requires both criteria and a complete duration',()=>{
 const high=[200,1000,400,1000,300,1000,400,1000];
 assert.match(score([...plan,...high]),/qualifies/);
 assert.match(score([...plan,...high.slice(0,6),200,1000]),/not cleared/);
 assert.match(score([...plan.slice(0,1),'2026-09-04',1000,2,3,...high]),/two weeks/);
});
