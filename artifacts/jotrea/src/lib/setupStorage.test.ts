import { afterEach, it, expect, vi } from 'vitest';
import { recoverSetup, saveSetup } from './setupStorage';

const journal = 'jotrea_setup_rollback_v1';
const prior = JSON.stringify({name:'Returning', units:'lbs', subscription:'free', notificationsEnabled:true});
const save = () => saveSetup({name:'Returning', units:'lbs', subscription:'free', gender:'female'},
  {id:'custom', brandName:'Test', genericName:'Test', dose:1, active:true, frequency:'daily', startDate:'2026-01-01'},
  [{date:'2026-01-01', id:'w0', weight:150}]);

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

it.each([1,2,3])('restores interrupted setup after %i writes before reopening', count => {
  localStorage.setItem(journal, JSON.stringify({jotrea_user:prior, jotrea_weights:null, jotrea_medication:null}));
  localStorage.setItem('jotrea_user', '{}');
  if (count >= 2) localStorage.setItem('jotrea_weights', '[{}]');
  if (count >= 3) localStorage.setItem('jotrea_medication', '{}');
  expect(recoverSetup()).toBe(true);
  expect(localStorage.getItem('jotrea_user')).toBe(prior);
  expect(localStorage.getItem('jotrea_weights')).toBeNull();
  expect(localStorage.getItem('jotrea_medication')).toBeNull();
  expect(save()).toBeTruthy();
  expect(recoverSetup()).toBe(true);
  expect(save()).toBeNull();
  expect(JSON.parse(localStorage.getItem('jotrea_user')!).notificationsEnabled).toBe(true);
  expect(JSON.parse(localStorage.getItem('jotrea_weights')!)).toHaveLength(1);
});

it('retains the journal when blocked, then restores without touching existing history', () => {
  localStorage.setItem(journal, JSON.stringify({jotrea_user:prior, jotrea_medication:null}));
  localStorage.setItem('jotrea_weights','[{"id":"existing"}]');
  vi.spyOn(Storage.prototype,'setItem').mockImplementationOnce(() => {throw new Error('blocked');});
  expect(recoverSetup()).toBe(false);
  expect(localStorage.getItem(journal)).not.toBeNull();
  expect(recoverSetup()).toBe(true);
  expect(save()).toBeTruthy();
  expect(localStorage.getItem('jotrea_weights')).toBe('[{"id":"existing"}]');
  expect(localStorage.getItem(journal)).toBeNull();
});

it('allows rebuilding a malformed tracker but does not overwrite unreadable history', () => {
  localStorage.setItem('jotrea_medication', '{');
  localStorage.setItem('jotrea_weights', '[');
  expect(save()).toBeNull();
  expect(localStorage.getItem('jotrea_weights')).toBe('[');
  localStorage.removeItem('jotrea_weights');
  expect(save()).toBeTruthy();
});
