import {render,screen,waitFor} from '@testing-library/react';
import {it,expect,vi} from 'vitest';
import App from './App';
vi.mock('@/pages/Dashboard',()=>({default:()=> <div>Tracker home</div>}));
vi.mock('@/pages/Onboarding',()=>({default:()=> <div>Begin setup</div>}));
vi.mock('@vercel/speed-insights/react',()=>({SpeedInsights:()=>null}));
vi.mock('@/utils/notifications',()=>({registerNotificationSW:vi.fn()}));
it.each(['/reset','/onboarding'])('opening %s cannot clear or restart a saved tracker',async path=>{
  const med=JSON.stringify({id:'semaglutide-wegovy',dose:0.25,brandName:'Wegovy',startDate:'2026-12-01',frequency:'weekly',active:true});
  localStorage.setItem('jotrea_medication',med);
  localStorage.setItem('jotrea_bloom_v1','{"plans":{},"logs":{}}');
  history.replaceState({},'',path);
  render(<App/>);
  await waitFor(()=>expect(screen.getByText('Tracker home')).toBeTruthy());
  expect(localStorage.getItem('jotrea_medication')).toBe(med);
  expect(localStorage.getItem('jotrea_bloom_v1')).not.toBeNull();
});
