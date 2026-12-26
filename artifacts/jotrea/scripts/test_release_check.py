"""Temporary synthetic ZIPs with no executable code, credentials, signatures or records."""
import contextlib
import io
import sys
from unittest.mock import patch
import plistlib
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile
from release_check import ART, APP, inspect_package, main


class ReleaseChecks(unittest.TestCase):
    def check_fixture(self, kind, extra=b'', missing=False):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/('fixture.' + kind)
            with ZipFile(path, 'w') as z:
                if kind == 'ipa':
                    root = 'Payload/Fixture.app/'
                    z.writestr(root+'Info.plist', plistlib.dumps(dict(CFBundleIdentifier='com.sparky.jotrea', CFBundleExecutable='Fixture')))
                    z.writestr(root+'Fixture', b'fixture')
                    z.writestr(root+'_CodeSignature/CodeResources', b'fixture')
                else:
                    root = 'base/assets/' if kind == 'aab' else 'assets/'
                    z.writestr('base/manifest/AndroidManifest.xml' if kind == 'aab' else 'AndroidManifest.xml', b'com.sparky.jotrea')
                    z.writestr('base/dex/classes.dex' if kind == 'aab' else 'classes.dex', b'fixture')
                    z.writestr('META-INF/TEST.RSA', b'fixture')
                z.writestr(root+'capacitor.config.json', b'{"appId":"com.sparky.jotrea"}')
                z.writestr(root+'public/index.html', b'<script src="/app.js"></script>')
                z.writestr(root+'public/app.js', b'jotrea_setup_rollback_v1')
                z.writestr(root+'public/lazy.js', extra)
                for name in ART[int(missing):]:
                    z.writestr(root+'public/'+name, (APP/'public'/name).read_bytes())
            return inspect_package(path, 'ios' if kind == 'ipa' else 'android')

    def test_missing_candidates_are_not_a_pass(self):
        with tempfile.TemporaryDirectory() as folder, patch('release_check.APP', Path(folder)), \
                patch.object(sys, 'argv', ['release_check.py']), contextlib.redirect_stdout(io.StringIO()) as report:
            self.assertEqual(main(), 2)
            self.assertEqual(report.getvalue().count('UNAVAILABLE'), 4)

    def test_invalid_package_is_not_a_pass(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'invalid.ipa'
            path.write_bytes(b'not an archive')
            with patch('release_check.APP', Path(folder)), patch.object(sys, 'argv', ['release_check.py', '--ios', str(path)]):
                self.assertEqual(main(), 1)

    def test_supported_paths(self):
        for kind in ('ipa', 'aab', 'apk'):
            self.assertEqual(self.check_fixture(kind), [])

    def test_lazy_analytics_and_missing_art(self):
        self.assertEqual(self.check_fixture('ipa', b'googletagmanager.com', True),
                         ['analytics marker', 'missing or changed artwork'])

    def test_capture_marker(self):
        self.assertEqual(self.check_fixture('aab', b'Unknown capture screen'), ['demo marker'])


if __name__ == '__main__':
    unittest.main()
