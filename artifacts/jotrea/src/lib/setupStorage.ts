import { isValidMedication, isValidUser } from '@/hooks/useMedication';
import type { MedicationData, UserData, WeightEntry } from '@/types';

const journal = 'jotrea_setup_rollback_v1';
const keys = ['jotrea_user', 'jotrea_weights', 'jotrea_medication'] as const;
type Snapshot = Record<typeof keys[number], string>;

// Match the app's invalid-profile/tracker fallback. Keep the original bytes
// in the journal until commit; never apply this fallback to weight history.
function parseRecord(raw: string | null): unknown {
  try { return raw === null ? null : JSON.parse(raw); }
  catch { return null; }
}

function write(key: string, value: string | null) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  if (localStorage.getItem(key) !== value) throw Error('Setup storage unavailable');
}

// Run before mounting any storage consumers. A remaining journal means the
// previous process did not commit. Restoring twice is safe after interruption.
export function recoverSetup(): boolean {
  try {
    const raw = localStorage.getItem(journal);
    if (raw === null) return true;
    const before = JSON.parse(raw);
    if (!before || !keys.every(k => before[k] === null || typeof before[k] === 'string' ||
        (k === 'jotrea_weights' && before[k] === undefined))) return false;
    for (const key of [...keys].reverse()) {
      if (before[key] !== undefined && localStorage.getItem(key) !== before[key]) write(key, before[key]);
    }
    write(journal, null);
    return true;
  } catch { return false; }
}

export function verified(snapshot: Snapshot) {
  try {
    // Native entitlement refresh can legitimately run during the final screens.
    const current = JSON.parse(localStorage.getItem('jotrea_user') ?? 'null');
    const expected = JSON.parse(snapshot.jotrea_user);
    return isValidUser(current) && localStorage.getItem(journal) === null &&
      localStorage.getItem('jotrea_medication') === snapshot.jotrea_medication &&
      localStorage.getItem('jotrea_weights') === snapshot.jotrea_weights &&
      Object.keys(expected).every(k => k.startsWith('subscription') || k === 'trialEndDate' ||
        JSON.stringify(current[k as keyof UserData]) === JSON.stringify(expected[k]));
  } catch { return false; }
}

export function saveSetup(profile: UserData, tracker: MedicationData, seed: WeightEntry[]): Snapshot | null {
  if (!recoverSetup() || !isValidUser(profile) || !isValidMedication(tracker)) return null;
  let next: Snapshot;
  try {
    const weights = localStorage.getItem('jotrea_weights');
    const history = weights === null ? [] : JSON.parse(weights);
    if (!Array.isArray(history)) return null;
    const user = localStorage.getItem('jotrea_user');
    const previous = parseRecord(user);
    const medication = localStorage.getItem('jotrea_medication');
    // Never replace a live tracker created since setup began.
    if (isValidMedication(parseRecord(medication))) return null;
    next = {
      jotrea_user: JSON.stringify({ ...(isValidUser(previous) ? previous : {}), ...profile }),
      jotrea_weights: history.length ? weights! : JSON.stringify(seed),
      jotrea_medication: JSON.stringify(tracker),
    };
    // Never duplicate, rewrite or roll back existing measurement history.
    write(journal, JSON.stringify({ jotrea_user: user, jotrea_medication: medication,
      jotrea_weights: history.length ? undefined : weights }));
    for (const key of keys) {
      if (localStorage.getItem(key) !== next[key]) write(key, next[key]);
    }
    if (!keys.every(key => localStorage.getItem(key) === next[key])) throw Error('Incomplete setup');
    write(journal, null);
  } catch {
    recoverSetup();
    return null;
  }
  for (const key of keys) window.dispatchEvent(new StorageEvent('storage', { key, newValue: next[key] }));
  return next;
}
