import base64
import importlib.util
import io
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
MODULE = ROOT / ('tools' if (ROOT / 'tools/forgejo_release.py').exists() else 'scripts') / 'forgejo_release.py'
spec = importlib.util.spec_from_file_location('forgejo_release', MODULE)
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


class ReleaseTests(unittest.TestCase):
    def test_existing_public_releases_cannot_be_overwritten(self):
        with patch.dict(os.environ, FORGEJO_TOKEN='fixture'):
            api = release.ReleaseApi('Turtle/client')
        with patch.object(api, 'tag'), patch.object(api, 'request', return_value={'draft': False}), patch.object(api, 'upload') as upload:
            with self.assertRaisesRegex(ValueError, 'already public'):
                api.publish('v1.0.0', 'version', [], '')
            upload.assert_not_called()

    def test_a_missing_source_tag_prevents_publication(self):
        with patch.dict(os.environ, FORGEJO_TOKEN='fixture'):
            api = release.ReleaseApi('Turtle/client')
        with patch.object(api, 'tag', side_effect=RuntimeError('missing source tag')), patch.object(api, 'request') as request:
            with self.assertRaises(RuntimeError):
                api.publish('v1.0.0', 'version', [], '')
            request.assert_not_called()

    def test_assets_are_uploaded_before_a_release_becomes_public(self):
        with patch.dict(os.environ, FORGEJO_TOKEN='fixture'):
            api = release.ReleaseApi('Turtle/client')
        events = []
        def request(path, method='GET', data=None, optional=False):
            events.append((method, data))
            return None if optional else {'id': 42, 'assets': []}
        with patch.object(api, 'tag'), patch.object(api, 'request', side_effect=request), patch.object(api, 'upload', side_effect=lambda *args: events.append(('upload', None))):
            api.publish('v1.0.0', 'version', [Path('client.zip')], '')
        self.assertEqual(events[1][1]['draft'], True)
        self.assertEqual(events[2][0], 'upload')
        self.assertEqual(events[-1], ('PATCH', {'draft': False, 'prerelease': False}))

    def test_github_annotated_tags_are_resolved_without_a_nonexistent_tags_api(self):
        with patch.dict(os.environ, GITHUB_RELEASE_TOKEN='fixture'):
            api = release.ReleaseApi('TurtleClient/turtleclient-launcher', github=True)
        calls = []
        def request(path):
            calls.append(path)
            return {'object': {'type': 'tag', 'sha': 'annotation'}} if '/git/ref/' in path else {'object': {'type': 'commit', 'sha': 'source'}}
        with patch.object(api, 'request', side_effect=request):
            self.assertEqual(api.tag('v2.3.27')['commit']['id'], 'source')
        self.assertIn('/git/ref/tags/', calls[0])

    def test_nsis_upload_and_manifest_use_the_same_download_name(self):
        signature = base64.b64encode(b'untrusted comment: fixture\nkey\ntrusted comment: fixture\nsig').decode()
        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ, GITHUB_RELEASE_TOKEN='fixture', FORGEJO_TOKEN='fixture'):
            installer = Path(folder, 'TurtleClient Launcher_2.3.27_x64-setup.exe')
            installer.write_bytes(b'fixture')
            filename = 'TurtleClient.Launcher_2.3.27_x64-setup.exe'
            manifest = release.update_manifest('2.3.27', installer, signature)
            self.assertTrue(manifest['platforms']['windows-x86_64']['url'].endswith('/' + filename))
            self.assertEqual(release.asset_name(Path(str(installer) + '.sig')), filename + '.sig')
            for github in (True, False):
                api = release.ReleaseApi('Turtle/launcher', github=github)
                with self.subTest(github=github), patch.object(release.http.client, 'HTTPSConnection') as connect:
                    conn = connect.return_value
                    response = conn.getresponse.return_value
                    response.status = 201
                    response.read.return_value = release.json.dumps({'name': filename, 'size': 7}).encode()
                    api.upload(42, installer)
                    self.assertTrue(conn.putrequest.call_args.args[1].endswith('/assets?name=' + filename))
                    response.read.return_value = b'{"name":"different.exe","size":7}'
                    with self.assertRaisesRegex(ValueError, 'Unexpected release asset name'):
                        api.upload(42, installer)

    def test_normalized_name_collision_fails_before_upload(self):
        with patch.dict(os.environ, FORGEJO_TOKEN='fixture'):
            api = release.ReleaseApi('Turtle/launcher')
        draft = dict(id=42, draft=True, assets=[])
        with patch.object(api, 'tag'), patch.object(api, 'request', return_value=draft), patch.object(api, 'upload') as upload:
            with self.assertRaisesRegex(ValueError, 'Duplicate'):
                api.publish('v1', 'version', [Path('name one.exe'), Path('name.one.exe')], '')
            upload.assert_not_called()

    def test_updater_keeps_the_installed_bootstraps_signed_download_origin(self):
        signature = base64.b64encode(b'untrusted comment: fixture\nkey\ntrusted comment: fixture\nsig').decode()
        with tempfile.TemporaryDirectory() as folder:
            installer = Path(folder, 'launcher.exe')
            installer.write_bytes(b'fixture')
            manifest = release.update_manifest('2.3.27', installer, signature)
            self.assertEqual(manifest['platforms']['windows-x86_64']['url'], 'https://github.com/TurtleClient/turtleclient-launcher/releases/download/v2.3.27/launcher.exe')
            for version, bad_signature in [('2.3.65536', signature), ('2.3.27', 'bad'), ('2.3.27', base64.b64encode(b'untrusted comment: no trusted line').decode())]:
                with self.subTest(version=version, signature=bad_signature), self.assertRaises(ValueError):
                    release.update_manifest(version, installer, bad_signature)

    def test_release_credentials_are_not_forwarded_to_another_host(self):
        request = release.Request('https://git.roguepawn.studio/asset', headers={'Authorization': 'token fixture'})
        with self.assertRaisesRegex(ValueError, 'another host'):
            release.SameHostRedirect().redirect_request(request, None, 302, 'redirect', {}, 'https://example.org/asset')

    def test_private_asset_download_uses_repository_scoped_authentication(self):
        with patch.dict(os.environ, FORGEJO_TOKEN='fixture'):
            api = release.ReleaseApi('Turtle/private')
        asset = dict(name='client.zip', size=3, uuid='20e58b68-71c7-4ed9-9f29-1380433be0da',
                     browser_download_url='https://example.org/untrusted')
        requests = []
        def download(request, timeout):
            requests.append(request)
            return io.BytesIO(b'ZIP')
        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ, FORGEJO_DOWNLOAD_TOKEN='download-fixture'), patch.object(sys, 'argv', ['release', 'download', '--tag', 'v1', '--directory', folder]), patch.object(release, 'ReleaseApi', return_value=api), patch.object(api, 'request', return_value=dict(draft=False, assets=[asset])), patch.object(release, 'urlopen', side_effect=download):
            release.main()
            self.assertEqual(Path(folder, 'client.zip').read_bytes(), b'ZIP')
        self.assertEqual(requests[0].full_url, 'https://git.roguepawn.studio/Turtle/private/attachments/' + asset['uuid'])
        self.assertEqual(requests[0].get_header('Authorization'), 'token download-fixture')

    def test_attachment_path_traversal_is_rejected_before_download(self):
        with patch.dict(os.environ, FORGEJO_TOKEN='fixture'):
            api = release.ReleaseApi('Turtle/private')
        asset = dict(name='client.zip', size=3, uuid='../../other')
        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ, FORGEJO_DOWNLOAD_TOKEN='download-fixture'), patch.object(sys, 'argv', ['release', 'download', '--tag', 'v1', '--directory', folder]), patch.object(release, 'ReleaseApi', return_value=api), patch.object(api, 'request', return_value=dict(draft=False, assets=[asset])), patch.object(release, 'urlopen') as download:
            with self.assertRaisesRegex(ValueError, 'Invalid attachment UUID'):
                release.main()
            download.assert_not_called()

    def test_missing_download_credential_stops_before_request_or_file_write(self):
        with patch.dict(os.environ, FORGEJO_TOKEN='fixture'):
            api = release.ReleaseApi('Turtle/private')
        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ, FORGEJO_DOWNLOAD_TOKEN=''), patch.object(sys, 'argv', ['release', 'download', '--tag', 'v1', '--directory', folder]), patch.object(release, 'ReleaseApi', return_value=api), patch.object(api, 'request') as request:
            with self.assertRaisesRegex(ValueError, 'RELEASE_DOWNLOAD_TOKEN'):
                release.main()
            request.assert_not_called()
            self.assertEqual(list(Path(folder).iterdir()), [])


if __name__ == '__main__':
    unittest.main()
