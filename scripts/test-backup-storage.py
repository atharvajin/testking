import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
import os
import subprocess
from unittest.mock import patch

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

    def test_restore_container_can_read_private_runner_files_through_its_group(self):
        listing = '\n'.join(f'{i}; 1259 42 TABLE {schema} {table} postgres\n{i+100}; 0 42 TABLE DATA {schema} {table} postgres'
                            for i, (schema, table) in enumerate(restore.TABLES, 1))
        commands = []
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / 'storage').mkdir()
            (root / 'storage/manifest.json').write_text('{"objects":[]}')
            (root / 'database.dump').write_bytes(b'synthetic dump')
            def command(args, **_kwargs):
                commands.append(args)
                if '--list' in args: return listing
                if '--section=pre-data' in args:
                    if os.name == 'posix':
                        self.assertEqual(root.stat().st_mode & 0o777, 0o750)
                        self.assertEqual((root / 'database.dump').stat().st_mode & 0o777, 0o640)
                    raise RuntimeError('fixture stop before recovery')
                return ''
            with patch.object(restore, 'run', side_effect=command), patch.object(restore.subprocess, 'run'):
                with self.assertRaisesRegex(RuntimeError, 'fixture stop'): restore.rehearse(root)
            start = next(args for args in commands if '--group-add' in args)
            self.assertEqual(start[start.index('--group-add') + 1], str(root.stat().st_gid))
            self.assertIn('--network', start)
            readiness = next(args for args in commands if 'pg_isready' in args)
            self.assertIn('127.0.0.1', readiness)

    def test_restore_failures_never_print_database_row_contents(self):
        failure = subprocess.CalledProcessError(1, ['pg_restore'], stderr='permission denied: sensitive-student@example.invalid')
        with patch.object(restore.subprocess, 'run', side_effect=failure):
            with self.assertRaisesRegex(RuntimeError, 'permission denied') as caught: restore.run(['pg_restore'])
        self.assertNotIn('sensitive-student', str(caught.exception))

    def test_archive_row_counts_handle_copy_boundaries_and_reject_truncation(self):
        source = ['-- fixture\n', 'COPY auth.users (id) FROM stdin;\n', 'user-one\n', 'user-two\\ncontinued\n', '\\.\n',
                  'COPY public.attempts (id) FROM stdin;\n', 'attempt-one\n', '\\.\n']
        counts = restore.count_copy_rows(source)
        self.assertEqual(counts['auth.users'], 2)
        self.assertEqual(counts['public.attempts'], 1)
        self.assertEqual(counts['public.attempt_answers'], 0)
        with self.assertRaisesRegex(ValueError, 'Incomplete'): restore.count_copy_rows(source[:-1])
        with self.assertRaisesRegex(ValueError, 'Unexpected'): restore.count_copy_rows(['COPY private.other (id) FROM stdin;\n'])

if __name__ == '__main__': unittest.main()
