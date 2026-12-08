import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest

def module(name):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(name + '.py'))
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result

backup = module('backup-storage')
restore = module('verify-backup-restore')

class StorageBackupTests(unittest.TestCase):
    def test_nested_files_are_downloaded_and_verified_without_using_names_as_local_paths(self):
        seen = []
        def request(req):
            seen.append(req.full_url)
            path = req.full_url.split('/storage/v1/')[1]
            if path == 'bucket': value = [{'id': 'question-banks', 'public': False}]
            elif path.startswith('object/list/'):
                prefix = json.loads(req.data)['prefix']
                value = [{'name':'folder','id':None}] if not prefix else [{'name':'exam.csv','id':'object'}]
            else: return io.BytesIO(b'fixture-content')
            return io.BytesIO(json.dumps(value).encode())
        with tempfile.TemporaryDirectory() as directory:
            self.assertEqual(backup.export_storage('https://example.supabase.co', 'fake-secret', directory, request), 1)
            restore.verify_storage(directory)
            manifest = json.loads((Path(directory) / 'manifest.json').read_text())
            self.assertEqual(manifest['objects'][0]['name'], 'folder/exam.csv')
            saved = Path(directory) / manifest['objects'][0]['file']
            saved.write_bytes(b'corrupted')
            with self.assertRaises(ValueError): restore.verify_storage(directory)
        self.assertTrue(all(url.startswith('https://example.supabase.co/storage/v1/') for url in seen))

    def test_credentials_cannot_be_sent_to_non_https_or_credential_bearing_origins(self):
        for origin in ['http://example.invalid','https://user:password@example.invalid','https://example.invalid/?secret=x']:
            with self.assertRaises(ValueError): backup.export_storage(origin, 'fake', '.', lambda _: self.fail('Network used'))

if __name__ == '__main__': unittest.main()
