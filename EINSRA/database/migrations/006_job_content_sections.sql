ALTER TABLE jobs
ADD COLUMN IF NOT EXISTS content_sections JSONB NOT NULL DEFAULT
'{"responsibilities":"","requirements":"","benefits":"","other":[]}'::jsonb;