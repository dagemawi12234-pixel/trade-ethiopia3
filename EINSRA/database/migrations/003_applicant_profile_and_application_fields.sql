BEGIN;

-- Extend applicant registration profile
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS age INTEGER,
  ADD COLUMN IF NOT EXISTS gender VARCHAR(30),
  ADD COLUMN IF NOT EXISTS telegram_username VARCHAR(100);

ALTER TABLE seeker_profiles
  ADD COLUMN IF NOT EXISTS portfolio_url TEXT;

-- Extend job application details
ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS additional_cv_url TEXT,
  ADD COLUMN IF NOT EXISTS additional_portfolio_url TEXT;

COMMIT;