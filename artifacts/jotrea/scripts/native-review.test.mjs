import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('main storyboard loads the bridge registering the StoreKit request',()=>{
 assert.match(source('ios/App/App/Base.lproj/Main.storyboard'),/customClass="JotreaBridgeController" customModule="App"/);
 const swift=source('ios/App/App/AppDelegate.swift');
 assert.match(swift,/registerPluginInstance\(JotreaReviewPlugin\(\)\)/);
 assert.match(swift,/jsName = "JotreaReview"/);
 assert.match(swift,/AppStore.requestReview\(in: scene\)/);
});
test('Play review bridge is registered before activity startup',()=>{
 const root='android/app/src/main/java/com/sparky/jotrea/';
 assert.match(source(root+'MainActivity.java'),/registerPlugin\(JotreaReviewPlugin.class\);[\s\S]*super.onCreate/);
 assert.match(source(root+'JotreaReviewPlugin.java'),/@CapacitorPlugin\(name = "JotreaReview"\)/);
 assert.match(source('android/app/build.gradle'),/com.google.android.play:review:2\.0\.2/);
});
