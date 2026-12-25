-- Daily check: remember the hash of the LIVE official page (not of our curated Markdown).
-- Without this the daily check compared two different texts and reported drift every day.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS live_hash TEXT;
