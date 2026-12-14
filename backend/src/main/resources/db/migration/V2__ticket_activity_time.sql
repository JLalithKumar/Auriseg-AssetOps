ALTER TABLE tickets ADD COLUMN updated_at timestamptz;
UPDATE tickets SET updated_at = created_at;
ALTER TABLE tickets ALTER COLUMN updated_at SET NOT NULL;
ALTER TABLE tickets ALTER COLUMN updated_at SET DEFAULT now();
