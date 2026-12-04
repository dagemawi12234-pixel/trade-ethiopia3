BEGIN;

-- Additional job requirements
ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS required_experience TEXT,
  ADD COLUMN IF NOT EXISTS education TEXT,
  ADD COLUMN IF NOT EXISTS qualifications TEXT;

-- Applicant information snapshot and application details
ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS applicant_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS applicant_contact VARCHAR(100),
  ADD COLUMN IF NOT EXISTS telegram_username VARCHAR(100),
  ADD COLUMN IF NOT EXISTS experience TEXT,
  ADD COLUMN IF NOT EXISTS portfolio_url TEXT,
  ADD COLUMN IF NOT EXISTS additional_info TEXT,
  ADD COLUMN IF NOT EXISTS cover_letter TEXT,
  ADD COLUMN IF NOT EXISTS seen_at TIMESTAMPTZ;

-- Speed up employer dashboard queries for unseen applications
CREATE INDEX IF NOT EXISTS idx_applications_unseen
  ON applications (job_id, created_at DESC)
  WHERE seen_at IS NULL;

COMMIT;
