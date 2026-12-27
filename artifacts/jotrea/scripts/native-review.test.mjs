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
test('iOS 27 launches the Capacitor storyboard through a single window scene', () => {
  const plist = source('ios/App/App/Info.plist');
  assert.doesNotMatch(plist, /<key>UIMainStoryboardFile<\/key>/);
  assert.match(plist, /UIApplicationSceneManifest[\s\S]*UIApplicationSupportsMultipleScenes<\/key>\s*<false\/>[\s\S]*UISceneConfigurations[\s\S]*UIWindowSceneSessionRoleApplication/);
  assert.match(plist, /UISceneDelegateClassName<\/key>\s*<string>\$\(PRODUCT_MODULE_NAME\)\.SceneDelegate<\/string>/);
  assert.match(plist, /UISceneStoryboardFile<\/key>\s*<string>Main<\/string>/);
  assert.match(plist, /UILaunchStoryboardName<\/key>\s*<string>LaunchScreen<\/string>/);
  const swift = source('ios/App/App/AppDelegate.swift');
  assert.match(swift, /class SceneDelegate: UIResponder, UIWindowSceneDelegate\s*\{\s*var window: UIWindow\?/);
  assert.match(swift, /connectionOptions.urlContexts/);
  assert.match(swift, /connectionOptions.userActivities/);
});
