ALTER TABLE jobs
ADD COLUMN telegram_message_id BIGINT,
ADD COLUMN published_at TIMESTAMPTZ;