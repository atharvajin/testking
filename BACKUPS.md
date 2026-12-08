# Recovery backups

The `Encrypted database backup` GitHub Actions workflow runs daily at 02:00 IST and can be started manually. It requires repository secrets `SUPABASE_DB_URL` (session pooler URL with `sslmode=require`), `BACKUP_PASSPHRASE` and `SUPABASE_SERVICE_ROLE_KEY`. Store these directly in GitHub; never put their values in source, a public environment variable or chat. Missing configuration fails the job visibly.

The package includes database schema/data/permissions for public, private, auth, storage, telemetry and migration history, plus current Storage object bytes, bucket metadata and per-file SHA-256 checksums. Storage history/versioned objects are not exported. Keep copies of project configuration (OAuth providers, redirect URLs, CAPTCHA, SMTP, API/encryption keys, extensions, cron settings and Vercel environment variables) separately in the owner's secret manager. A logical database dump does not clone managed platform settings or encryption root keys.

Each run checks required tables in the archive, downloads Storage files, validates their checksums, and restores eight core tables into a fresh network-isolated PostgreSQL container. It compares restored row counts with the archive's COPY data. This exercises account identities, profiles, tests, attempts, answers, snapshots and heatmap totals without touching production. It does not claim a complete managed-Supabase-project restore. The full package is encrypted with AES-256 and decrypted/compared locally before upload; only the encrypted package and its checksum are retained for 90 days.

## Recovery procedure

1. Download a successful `recovery-backup-<run-id>` artifact and verify its SHA-256 checksum. Decrypt on a trusted machine using the separately held passphrase, never through a public website. Treat the contents as private student information.
2. Prepare an **isolated replacement Supabase project**, with compatible Postgres/Auth/Storage versions, roles and required extensions. Follow [Supabase's restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore), including its encryption-key requirements. Never restore over production as a test.
3. Restore the appropriate application schemas and data from `database.dump`. Existing managed auth/storage schemas require the documented migration procedure rather than blindly recreating them. Reapply grants, policies and required schedules. Restore auth records together with application data so user identifiers still match.
4. Recreate bucket settings and upload each file from `storage/manifest.json` to its recorded bucket/name. Its `file` field points to the local hashed filename; verify `sha256` and `size` before uploading. Do not replace object bytes by restoring Storage metadata alone.
5. Restore platform configuration and secrets separately. Verify user/profile counts, submitted scores, answer/snapshot counts, Storage downloads, student ownership denials, login, administrator MFA, exam start/save/clear/submit and heatmap access on the isolated project.
6. Only after these checks pass, change production connection settings and deploy. Keep the original project and encrypted backup until the recovery is confirmed.

The rehearsal script intentionally has no production restore connection parameter: it restores only into a disposable local Docker container. Running it does not change the source project or its region.
