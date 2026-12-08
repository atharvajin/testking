"""Rehearse core-table recovery in a disposable, network-isolated PostgreSQL container."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import time
import uuid

TABLES = [('auth', 'users'), ('auth', 'identities'), ('public', 'profiles'), ('public', 'tests'),
          ('public', 'attempts'), ('public', 'attempt_answers'), ('private', 'attempt_content'), ('telemetry', 'hm_pages')]

def run(args, **kwargs):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, **kwargs).stdout

def verify_storage(directory):
    directory = Path(directory)
    manifest = json.loads((directory / 'manifest.json').read_text(encoding='utf-8'))
    for obj in manifest['objects']:
        if not re.fullmatch('[a-f0-9]{64}', obj['file']):
            raise ValueError('Invalid backup filename.')
        payload = (directory / obj['file']).read_bytes()
        if len(payload) != obj['size'] or hashlib.sha256(payload).hexdigest() != obj['sha256']:
            raise ValueError('Storage checksum mismatch.')

def rehearse(directory):
    directory = Path(directory).resolve()
    verify_storage(directory / 'storage')
    name = 'ilovemocks-restore-' + uuid.uuid4().hex
    mount = ['--mount', f'type=bind,src={directory},dst=/backup,readonly']
    listing = run(['docker', 'run', '--rm', '--network', 'none', *mount, 'postgres:17', 'pg_restore', '--list', '/backup/database.dump'])
    schema, data = [], []
    for line in listing.splitlines():
        parts = line.split()
        if len(parts) < 7 or parts[3] != 'TABLE':
            continue
        if parts[4] == 'DATA' and tuple(parts[5:7]) in TABLES:
            data.append(line)
        elif tuple(parts[4:6]) in TABLES:
            schema.append(line)
    if len(schema) != len(TABLES) or len(data) != len(TABLES):
        raise ValueError('Required recovery tables missing.')
    (directory / 'restore-schema.list').write_text('\n'.join(schema), encoding='utf-8')
    (directory / 'restore-data.list').write_text('\n'.join(data), encoding='utf-8')
    try:
        run(['docker', 'run', '-d', '--name', name, '--network', 'none', '--read-only', '--user', '999:999',
             '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--memory', '1g', '--cpus', '2', '--pids-limit', '128',
             '--tmpfs', '/var/lib/postgresql/data:rw,uid=999,gid=999,mode=0700',
             '--tmpfs', '/var/run/postgresql:rw,uid=999,gid=999', '--tmpfs', '/tmp:rw',
             '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', *mount, 'postgres:17'])
        for attempt in range(30):
            try:
                run(['docker', 'exec', name, 'pg_isready', '-U', 'postgres'])
                break
            except subprocess.CalledProcessError:
                if attempt == 29:
                    raise
                time.sleep(1)
        sql = "create schema auth;create schema private;create schema telemetry;create schema extensions;create function auth.uid() returns uuid language sql as $$select null::uuid$$;create extension if not exists pgcrypto with schema extensions;create extension if not exists \"uuid-ossp\" with schema extensions;"
        run(['docker', 'exec', name, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', sql])
        restore = ['docker', 'exec', name, 'pg_restore', '-U', 'postgres', '-d', 'postgres', '--exit-on-error', '--no-owner', '--no-privileges']
        run([*restore, '--section=pre-data', '--use-list=/backup/restore-schema.list', '/backup/database.dump'])
        expected = {'.'.join(table): 0 for table in TABLES}
        command = ['docker', 'exec', name, 'pg_restore', '--data-only', '--use-list=/backup/restore-data.list', '/backup/database.dump']
        with subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True) as process:
            copying = None
            for line in process.stdout:
                if copying is not None:
                    if line.rstrip('\n') == '\\.':
                        copying = None
                    else:
                        expected[copying] += 1
                elif line.startswith('COPY '):
                    copying = line.split()[1].replace('"', '')
                    if copying not in expected:
                        raise ValueError('Unexpected recovery table.')
            if process.wait() != 0:
                raise ValueError('Could not decode archive data.')
        run([*restore, '--data-only', '--use-list=/backup/restore-data.list', '/backup/database.dump'])
        for table, count in expected.items():
            actual = run(['docker', 'exec', name, 'psql', '-U', 'postgres', '-At', '-c', 'select count(*) from ' + table]).strip()
            if int(actual) != count:
                raise ValueError('Restored row count mismatch.')
    finally:
        subprocess.run(['docker', 'rm', '--force', name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

if __name__ == '__main__':
    try:
        rehearse('out/recovery')
        print('Core-table data recovery rehearsal and Storage checksum checks passed. No production database was changed.')
    except Exception:
        raise SystemExit('Backup restore rehearsal failed; the package will not be published as verified.')
