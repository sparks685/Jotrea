"""Offline static evidence only. No extraction, execution, network or signature claims."""
import argparse
import hashlib
import json
from pathlib import Path
import plistlib
import re
import zipfile

APP = Path(__file__).resolve().parents[1]
IDENTITY = 'com.sparky.jotrea'
ART = [f'images/bloom/{style}{pose}.webp'
       for style in ('', 'styles/iris-', 'styles/mint-')
       for pose in ('hello', 'celebration', 'garden', 'pillbox')]
ANALYTICS = re.compile(rb'googletagmanager|google-analytics\.com|firebase[./]analytics|FirebaseAnalytics|app-measurement\.com|api\.amplitude\.com|api\.mixpanel\.com|posthog\.com|gtag\s*\(', re.I)
DEMO = re.compile(rb'Unknown capture screen|demo-seed|demo-(?:dose|weight|companion|visit-note)-01|seedDemoData|/screenshot-seed|["\']id["\']:\s*["\']demo-', re.I)


def inspect_web(files):
    flags = []
    index = files.get('index.html', b'')
    entries = re.findall(rb'<script[^>]*\bsrc=["\']([^"\']+)', index, re.I)
    if not entries or any(not files.get(src.decode().lstrip('/')) for src in entries):
        flags.append('missing or external script entry')
    content = b'\n'.join(v for k, v in files.items() if k.lower().endswith(('.html','.js','.mjs','.json','.cjs','.map')))
    if ANALYTICS.search(content):
        flags.append('analytics marker')
    if DEMO.search(content) or any('demo-seed' in k for k in files):
        flags.append('demo marker')
    if b'jotrea_setup_rollback_v1' not in content:
        flags.append('setup recovery marker missing')
    if any('speed-insights/script' in k for k in files):
        flags.append('bundled Speed Insights loader')
    if b'speed-insights' in content:
        print('  REVIEW: Speed Insights present; verify runtime requests on device')
    missing = [k for k in ART if not files.get(k) or files[k] != (APP/'public'/k).read_bytes()]
    print(f'  Joti artwork matches: {len(ART)-len(missing)}/{len(ART)}')
    if missing:
        flags.append('missing or changed artwork')
    return flags


def inspect_package(path, platform):
    flags = []
    with path.open('rb') as stream:
        print('  SHA256:', hashlib.file_digest(stream, 'sha256').hexdigest())
    with zipfile.ZipFile(path) as z:
        names = set(z.namelist())
        if len(names) != len(z.infolist()) or sum(i.file_size for i in z.infolist()) > 512*1024**2:
            raise ValueError('Ambiguous or oversized package')
        if platform == 'ios':
            plist, = [n for n in names if re.fullmatch(r'Payload/[^/]+\.app/Info.plist', n)]
            info = plistlib.loads(z.read(plist))
            root = plist[:-len('Info.plist')]
            if info.get('CFBundleIdentifier') != IDENTITY:
                flags.append('unexpected iOS identity')
            if not z.read(root + '_CodeSignature/CodeResources'):
                flags.append('missing signature resources')
            binaries = [root + info['CFBundleExecutable']]
        else:
            base = 'base/' if 'base/manifest/AndroidManifest.xml' in names else ''
            root = base + 'assets/'
            manifest = z.read('base/manifest/AndroidManifest.xml' if base else 'AndroidManifest.xml')
            if not any(IDENTITY.encode(enc) in manifest for enc in ('utf8', 'utf-16le')):
                flags.append('missing Android identity marker')
            if base and not any(re.fullmatch(r'META-INF/[^/]+\.(RSA|DSA|EC)', n) for n in names):
                flags.append('missing AAB signing metadata')
            binaries = [n for n in names if n.endswith('.dex')]
            if not binaries:
                flags.append('no Android code')
        config = json.loads(z.read(root + 'capacitor.config.json'))
        if config.get('appId') != IDENTITY or config.get('server', {}).get('url'):
            flags.append('unexpected Capacitor identity or remote server')
        if any(ANALYTICS.search(n.encode()) for n in names) or any(ANALYTICS.search(z.read(n)) for n in binaries):
            flags.append('native analytics marker')
        prefix = root + 'public/'
        flags += inspect_web({n[len(prefix):]:z.read(n) for n in names if n.startswith(prefix)})
    return flags


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ios', type=Path, help='candidate IPA')
    parser.add_argument('--android', type=Path, help='candidate AAB or APK')
    args = parser.parse_args()
    failed = False
    unavailable = False
    for label, path, platform in [
        ('iOS web copy', APP/'ios/App/App/public', None),
        ('Android web copy', APP/'android/app/src/main/assets/public', None),
        ('iOS candidate', args.ios, 'ios'), ('Android candidate', args.android, 'android')]:
        print(label)
        if path is None or not path.exists():
            print('  UNAVAILABLE')
            unavailable = True
            continue
        try:
            flags = inspect_package(path, platform) if platform else inspect_web({
                p.relative_to(path).as_posix():p.read_bytes() for p in path.rglob('*') if p.is_file()})
        except Exception as error:
            flags = ['could not inspect: ' + type(error).__name__]
        print('  HOLD: ' + '; '.join(flags) if flags else '  PASS: static checks only')
        failed |= bool(flags)
    print('NOT VERIFIED: signatures, runtime traffic, physical devices, sandbox purchases. HOLD release.')
    return 1 if failed else 2 if unavailable else 0


if __name__ == '__main__':
    raise SystemExit(main())
