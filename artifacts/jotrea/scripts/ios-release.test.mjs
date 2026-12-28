import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { versionForRelease } from './ios-release.mjs';

const project = readFileSync(new URL('../ios/App/App.xcodeproj/project.pbxproj', import.meta.url), 'utf8');
const nonVersionSettings = text => text.replace(/(MARKETING_VERSION|CURRENT_PROJECT_VERSION) = [\d.]+;/g, '');

test('prepares both iOS configurations without touching signing or incrementing on retries', () => {
  const result = versionForRelease(project);
  assert.equal(nonVersionSettings(result), nonVersionSettings(project));
  assert.equal(result.match(/MARKETING_VERSION = 1\.4;/g)?.length, 2);
  assert.equal(versionForRelease(result), result);
});

test('advances a higher local build and refuses to downgrade a newer release', () => {
  const local = project.replaceAll(/MARKETING_VERSION = [\d.]+;/g, 'MARKETING_VERSION = 1.3;')
    .replaceAll(/CURRENT_PROJECT_VERSION = \d+;/g, 'CURRENT_PROJECT_VERSION = 21;');
  assert.equal(versionForRelease(local).match(/CURRENT_PROJECT_VERSION = 22;/g)?.length, 2);
  assert.throws(() => versionForRelease(local.replaceAll('MARKETING_VERSION = 1.3;', 'MARKETING_VERSION = 1.5;')));
});

test('prepares build 15 over the previous TestFlight build 14', () => {
  const prior = project.replaceAll(/MARKETING_VERSION = [\d.]+;/g, 'MARKETING_VERSION = 1.4;')
    .replaceAll(/CURRENT_PROJECT_VERSION = \d+;/g, 'CURRENT_PROJECT_VERSION = 14;');
  const next = versionForRelease(prior);
  assert.equal(next.match(/CURRENT_PROJECT_VERSION = 15;/g)?.length, 2);
  assert.equal(versionForRelease(next), next);
});
