// Run from the repo root after a root-base production build.
import { readFileSync, writeFileSync, copyFileSync, cpSync, mkdirSync } from 'node:fs';
const seed=JSON.parse(readFileSync('marketing/google-play/demo-seed.json','utf8'));
const app='artifacts/jotrea/';
const preview='generated-artifacts/store/preview';
for (const name of ['pillbox', 'garden']) {
  const path = `${app}dist/images/bloom/${name}.webp`;
  const file = readFileSync(path);
  if (file.toString('ascii',0,4)!=='RIFF' || file.toString('ascii',8,12)!=='WEBP') {
    throw Error(`Invalid Joti WebP: ${path}`);
  }
}
function initialize(d) {
  // A window-local store never reads or overwrites a visitor's real records.
  const data=new Map();
  Object.defineProperty(window,'localStorage',{value:{
    getItem:key=>data.get(key)??null, setItem:(key,value)=>data.set(key,String(value)),
    removeItem:key=>data.delete(key), clear:()=>data.clear()
  }});
  const slide=Number(new URLSearchParams(location.search).get("screen"));
  const route=['/','/','/','/weight','/visit-notes','/visit-summary'][slide];
  if (!route) throw Error('Unknown capture screen');
  document.documentElement.dataset.screen=String(slide);
  const RealDate=Date;
  window.Date=class extends RealDate {
    static now(){return new RealDate(2026,10,14,10,30).valueOf()}
    constructor(...args){super(...(args.length?args:[Date.now()]))}
  };
  if(slide===2){
    const show=()=>{const row=document.querySelector('.jb-panel-head');if(!row)return requestAnimationFrame(show);row.scrollIntoView()};requestAnimationFrame(show);
  }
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
    plus_guide_seen:true,bloom_visible:slide!==1,
    bloom_v1:{plans:{[date(-12)]:{groups:[1,1,1,1].map(count=>({days:[0,1,2,3,4,5,6],count})),names:[]}},
    logs:Object.fromEntries([4,4,2,4,4,1].map((n,i)=>[date(i-5),Object.fromEntries(['08:12','12:15','18:10','21:45'].slice(0,n).map((t,k)=>['c'+k+'-0',t]))]))},
    user:{...d.user,name:'Sam',activityLevel:null,subscription:plus?'premium':'free',glpStartDate:date(-42)},
    medication:{...d.medication,startDate:date(-42)},doses:dated(d.doses),weights:dated(d.weights),
    daily_checkin:{date:date(0),water:false,protein:false,steps:false},why_dismissed:true,
    medication_cabinet:plus?d.cabinet.map(m=>({...m,startDate:date(m.createdAtOffset),createdAt:date(m.createdAtOffset),refillReminderDate:m.active?date(m.refillReminderDateOffset):undefined})):[],
    companion_medications:plus?d.companions.map(c=>({...c,createdAt:date(c.createdAtOffset)})):[],
    visit_notes:plus?d.visitNotes.map(v=>({...v,visitDate:date(v.visitDateOffset),createdAt:date(v.createdAtOffset),updatedAt:date(v.visitDateOffset),followUps:dated(v.followUps)})):[]
  };
  for(const [key,value] of Object.entries(records)) localStorage.setItem('jotrea_'+key,JSON.stringify(value));
  localStorage.setItem('jotrea_theme','light');
}
const html=readFileSync(app+'dist/index.html','utf8').replace('<head>',()=>`<head><script>(${initialize})(${JSON.stringify(seed).replaceAll('<','\\u003c')})</script>`);
// Never stage demo records or capture scripts in public/ or dist/.
mkdirSync('generated-artifacts/store',{recursive:true});
mkdirSync(preview); // Refuse to mix builds or overwrite an existing directory.
for (const dir of ['assets', 'images']) cpSync(app+'dist/'+dir,preview+'/'+dir,{recursive:true});
writeFileSync(preview+'/fictional.html',html,{flag:'wx'});
for (const file of ['capture.html','readiness.mjs']) copyFileSync('marketing/bloom/'+file,preview+'/'+file,1);
console.log(`Serve locally: python -m http.server 4173 --bind 127.0.0.1 --directory ${preview}`);
