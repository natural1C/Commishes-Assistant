ALTER TABLE artworks
ADD COLUMN status_before_missing TEXT
CHECK (
    status_before_missing IS NULL
    OR status_before_missing IN ('active', 'archived', 'sold')
);