import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const html=readFileSync(new URL('../../../marketing/measurement/Jotrea-report.html',import.meta.url),'utf8');
const {rate,parseCSV,rows}=runInNewContext(html.split('<script>')[1].split('const $=')[0]+';({rate,parseCSV,rows})');
test('maturity through the final cohort date, missing and zero values',()=>{
 const r=(a,b,d)=>rate(a,b,d,'2026-01-01','2026-01-31','2026-02-07');
 assert.equal(r('4','10',7),'40.0%');assert.equal(r('0','10',7),'0.0%');assert.equal(r('0','0',1),'No base');assert.equal(r('4','',1),'Unavailable');assert.equal(r('4','10',30),'Too early');assert.equal(r('11','10',1),'Check counts');
});
test('template rejects invalid fields and extra columns, preserves fictional mode',()=>{
 const csv=['mode,platform,start,end,cut','sample,iOS,,,',...rows.map(([k])=>k+',,')].join('\n');
 assert.equal(parseCSV(csv)[0][0],'sample');
 for(const replacement of ['setup,1,1,extra','setup,private,1','setup,=1,2'])assert.throws(()=>parseCSV(csv.replace('setup,,',replacement)));
});
