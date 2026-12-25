// Run from the repo root while the Jotrea Vite preview is running.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
const seed=JSON.parse(readFileSync('marketing/google-play/demo-seed.json','utf8'));
const app='artifacts/jotrea/';
function initialize(d) {
  // A window-local store never reads or overwrites a visitor's real records.
  const data=new Map();
  Object.defineProperty(window,'localStorage',{value:{
    getItem:key=>data.get(key)??null, setItem:(key,value)=>data.set(key,String(value)),
    removeItem:key=>data.delete(key), clear:()=>data.clear()
  }});
  const route=location.search.slice(1);
  // Advance the chart animation to its final frame before capture.
  if(route==="/weight"){
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>raf(t=>fn(t*15));
  }
  history.replaceState(null,'',route);
  const plus=['/visit-summary','/visit-notes','/medication-cabinet'].includes(route);
  const date=offset=>{
    const now=new Date();
    return new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()+offset)).toISOString().slice(0,10);
  };
  const dated=items=>items.map(item=>({...item,date:date(item.dateOffset)}));
  const records={
    user:{...d.user,subscription:plus?'premium':'free',glpStartDate:date(-42)},
    medication:{...d.medication,startDate:date(-42)},doses:dated(d.doses),weights:dated(d.weights),
    daily_checkin:{date:date(0),water:true,protein:true,steps:false},why_dismissed:true,
    medication_cabinet:plus?d.cabinet.map(m=>({...m,startDate:date(m.createdAtOffset),createdAt:date(m.createdAtOffset),refillReminderDate:m.active?date(m.refillReminderDateOffset):undefined})):[],
    companion_medications:plus?d.companions.map(c=>({...c,createdAt:date(c.createdAtOffset)})):[],
    visit_notes:plus?d.visitNotes.map(v=>({...v,visitDate:date(v.visitDateOffset),createdAt:date(v.createdAtOffset),updatedAt:date(v.visitDateOffset),followUps:dated(v.followUps)})):[]
  };
  for(const [key,value] of Object.entries(records)) localStorage.setItem('jotrea_'+key,JSON.stringify(value));
  localStorage.setItem('jotrea_theme','light');
}
const html=readFileSync(app+'index.html','utf8').replace('<head>',()=>`<head><script>(${initialize})(${JSON.stringify(seed).replaceAll('<','\\u003c')})</script>`);
writeFileSync(app+'fictional.html',html,{flag:'wx'});
copyFileSync('marketing/screenshots/iphone/capture.html',app+'capture.html',1);
