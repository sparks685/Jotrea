import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { loadEnv } from 'vite';
import { verifyAssets, versionForRelease } from './ios-release.mjs';

const env = loadEnv('production', process.cwd(), 'VITE_');
if (!env.VITE_REVENUECAT_IOS_API_KEY?.startsWith('appl_')) {
  throw new Error('Missing RevenueCat iOS public SDK configuration. Use the Mac configuration from your approved build.');
}
if ('VITE_REVIEWER_CODE' in env) throw new Error('Reviewer codes must stay server-side.');
const path = 'ios/App/App.xcodeproj/project.pbxproj';
const original = readFileSync(path, 'utf8');
const updated = versionForRelease(original);
const run = (...args) => execFileSync('pnpm', ['exec', ...args], {
  stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production' },
});
run('vite', 'build', '--base', '/');
// Only web assets changed. Preserve the approved native plugin versions and Podfile.lock.
run('cap', 'copy', 'ios');
verifyAssets('dist', 'ios/App/App/public');
if (original !== readFileSync(path, 'utf8')) throw new Error('Xcode project changed during preparation. Close Xcode and retry.');
if (updated !== original) writeFileSync(path, updated);
console.log(`Verified iOS assets for Jotrea 1.4 (${updated.match(/CURRENT_PROJECT_VERSION = (\d+)/)[1]}).`);
