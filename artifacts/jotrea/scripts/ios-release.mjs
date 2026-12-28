import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The Mac's project can contain local signing settings and later build numbers.
// Change only version fields, and do not increment again on repeat preparations.
export function versionForRelease(project) {
  const versions = [...project.matchAll(/MARKETING_VERSION = ([\d.]+);/g)].map(m => m[1]);
  const builds = [...project.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].map(m => Number(m[1]));
  if (versions.length !== 2 || builds.length !== 2 || new Set(versions).size !== 1 ||
      !/^1\.[234]$/.test(versions[0]) || !builds.every(Number.isSafeInteger)) {
    throw new Error('Unexpected iOS project versions. Check Debug and Release in Xcode before preparing 1.4.');
  }
  const build = Math.max(15, Math.max(...builds) + (versions[0] === '1.4' ? 0 : 1));
  return project.replaceAll(/MARKETING_VERSION = [\d.]+;/g, 'MARKETING_VERSION = 1.4;')
    .replaceAll(/CURRENT_PROJECT_VERSION = \d+;/g, `CURRENT_PROJECT_VERSION = ${build};`);
}

export function verifyAssets(dist, copy) {
  const matches = file => {
    const source = readFileSync(join(dist, file));
    if (!source.equals(readFileSync(join(copy, file)))) throw new Error(`Stale iOS file: ${file}`);
    return source.toString();
  };
  const index = matches('index.html');
  for (const [ext, markers] of Object.entries({
    js: ['Unnamed check-ins', 'Good afternoon!', 'unnamed check-in', 'Your medication history, trackers and reminders in one place.',
      'Check for a free trial', 'Start my ', 'Check that the App Store shows the free trial',
      'Billing starts when you confirm in the App Store', 'Check offer in the App Store'],
    css: ['.dark .jb.jb-intro .jb-primary', '.dark .jb .jb-slot.is-in', '#302e52', '#24243e', '.dark .jb-garden', '.dark .plus-trial-banner'],
  })) {
    const entry = index.match(new RegExp(`"/(assets/index-[\\w-]+\\.${ext})"`))?.[1];
    if (!entry) throw new Error(`Missing bundled ${ext} entry`);
    const text = matches(entry);
    for (const marker of markers) if (!text.includes(marker)) throw new Error(`Missing iOS update: ${marker}`);
  }
}
