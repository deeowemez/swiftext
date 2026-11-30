-- Firebase owns authentication: no password here. Email can be absent (e.g. phone sign-in).
ALTER TABLE users DROP COLUMN IF EXISTS password;
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;

-- Files: keep only the generated name; paths are resolved against STORAGE_ROOT/uploads.
ALTER TABLE files ADD COLUMN stored_name VARCHAR(255);
UPDATE files SET stored_name = regexp_replace(filepath, '^.*[/\\]', '');
ALTER TABLE files ALTER COLUMN stored_name SET NOT NULL;
ALTER TABLE files DROP COLUMN filepath;
ALTER TABLE files DROP COLUMN IF EXISTS mod_filepath;

ALTER TABLE files ALTER COLUMN last_modified TYPE TIMESTAMPTZ;
UPDATE files SET last_modified = now() WHERE last_modified IS NULL;
ALTER TABLE files ALTER COLUMN last_modified SET DEFAULT now();
ALTER TABLE files ALTER COLUMN last_modified SET NOT NULL;

ALTER TABLE files ADD COLUMN created_at TIMESTAMPTZ;
UPDATE files SET created_at = last_modified;
ALTER TABLE files ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE files ALTER COLUMN created_at SET NOT NULL;

ALTER TABLE files ADD COLUMN page_count INTEGER;
ALTER TABLE files ADD COLUMN size_bytes BIGINT;

CREATE INDEX IF NOT EXISTS idx_files_user_modified ON files (userID, last_modified DESC);

-- Highlights: one row per file, keyed by files.id only.
DELETE FROM highlights
WHERE id IN (
    SELECT id FROM (
        SELECT id, row_number() OVER (
            PARTITION BY file_id ORDER BY updated_at DESC NULLS LAST, id DESC
        ) AS rn
        FROM highlights
    ) ranked
    WHERE rn > 1
);
ALTER TABLE highlights ADD CONSTRAINT highlights_file_id_key UNIQUE (file_id);
DROP INDEX IF EXISTS idx_highlight_fileid;
ALTER TABLE highlights DROP COLUMN IF EXISTS filepath;

ALTER TABLE highlights ALTER COLUMN updated_at TYPE TIMESTAMPTZ;
UPDATE highlights SET updated_at = now() WHERE updated_at IS NULL;
ALTER TABLE highlights ALTER COLUMN updated_at SET DEFAULT now();
ALTER TABLE highlights ALTER COLUMN updated_at SET NOT NULL;
