PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS artworks (
    id TEXT PRIMARY KEY NOT NULL,
    file_path TEXT NOT NULL UNIQUE,
    file_name TEXT NOT NULL,
    title TEXT NOT NULL,
    file_hash TEXT,
    category TEXT NOT NULL DEFAULT 'uncategorized'
        CHECK (category IN ('adopt', 'furry', 'pony', 'human', 'crafts', 'costumes', 'uncategorized')),
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'archived', 'missing', 'sold')),
    is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
    auto_republish INTEGER NOT NULL DEFAULT 0 CHECK (auto_republish IN (0, 1)),
    default_duration_days INTEGER NOT NULL DEFAULT 7
        CHECK (default_duration_days IN (1, 3, 7)),
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
    missing_since INTEGER
);

CREATE INDEX IF NOT EXISTS idx_artworks_hash ON artworks(file_hash);
CREATE INDEX IF NOT EXISTS idx_artworks_status ON artworks(status);
CREATE INDEX IF NOT EXISTS idx_artworks_favorite ON artworks(is_favorite);

-- Auction values are snapshots: later artwork edits must not rewrite past auctions.
-- Prices are stored as integer minor units to avoid floating-point rounding errors.
CREATE TABLE IF NOT EXISTS auctions (
    id TEXT PRIMARY KEY NOT NULL,
    artwork_id TEXT NOT NULL REFERENCES artworks(id) ON DELETE RESTRICT,
    artwork_title_snapshot TEXT NOT NULL,
    category_snapshot TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    starting_price_minor INTEGER NOT NULL CHECK (starting_price_minor >= 0),
    buyout_price_minor INTEGER CHECK (buyout_price_minor IS NULL OR buyout_price_minor >= 0),
    currency_code TEXT NOT NULL DEFAULT 'EUR' CHECK (length(currency_code) = 3),
    buyout_multiplier_milli INTEGER NOT NULL DEFAULT 2000 CHECK (buyout_multiplier_milli > 0),
    duration_days INTEGER NOT NULL CHECK (duration_days IN (1, 3, 7)),
    status TEXT NOT NULL DEFAULT 'prepared'
        CHECK (status IN ('prepared', 'queued', 'published', 'ended', 'sold', 'cancelled', 'failed')),
    prepared_at INTEGER NOT NULL DEFAULT (unixepoch()),
    queued_at INTEGER,
    published_at INTEGER,
    ended_at INTEGER,
    external_auction_id TEXT,
    external_url TEXT,
    parent_auction_id TEXT REFERENCES auctions(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_auctions_artwork ON auctions(artwork_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auctions_status ON auctions(status);
CREATE INDEX IF NOT EXISTS idx_auctions_published ON auctions(published_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_auctions_external_id
    ON auctions(external_auction_id) WHERE external_auction_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS auction_queue (
    id TEXT PRIMARY KEY NOT NULL,
    auction_id TEXT NOT NULL UNIQUE REFERENCES auctions(id) ON DELETE CASCADE,
    queue_type TEXT NOT NULL CHECK (queue_type IN ('favorite', 'regular')),
    position INTEGER NOT NULL CHECK (position >= 0),
    scheduled_at INTEGER,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'paused', 'removed')),
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_queue_order ON auction_queue(status, queue_type, position);

CREATE TABLE IF NOT EXISTS price_history (
    id TEXT PRIMARY KEY NOT NULL,
    artwork_id TEXT NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
    old_price_minor INTEGER,
    new_price_minor INTEGER NOT NULL CHECK (new_price_minor >= 0),
    currency_code TEXT NOT NULL DEFAULT 'EUR',
    source TEXT NOT NULL DEFAULT 'manual',
    changed_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_price_history_artwork ON price_history(artwork_id, changed_at DESC);

CREATE TABLE IF NOT EXISTS watermark_templates (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    format TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS watermark_presets (
    id TEXT PRIMARY KEY NOT NULL,
    template_id TEXT REFERENCES watermark_templates(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('grid', 'full')),
    opacity REAL NOT NULL DEFAULT 0.25 CHECK (opacity >= 0 AND opacity <= 1),
    scale REAL NOT NULL DEFAULT 1 CHECK (scale > 0),
    rotation REAL NOT NULL DEFAULT 0,
    spacing REAL NOT NULL DEFAULT 0,
    anchor TEXT NOT NULL DEFAULT 'center',
    offset_x REAL NOT NULL DEFAULT 0,
    offset_y REAL NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS image_exports (
    id TEXT PRIMARY KEY NOT NULL,
    artwork_id TEXT REFERENCES artworks(id) ON DELETE SET NULL,
    source_path TEXT NOT NULL,
    output_path TEXT NOT NULL,
    output_format TEXT NOT NULL,
    width INTEGER NOT NULL CHECK (width > 0),
    height INTEGER NOT NULL CHECK (height > 0),
    quality INTEGER,
    watermark_preset_id TEXT REFERENCES watermark_presets(id) ON DELETE SET NULL,
    exported_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS activity_log (
    id TEXT PRIMARY KEY NOT NULL,
    event_type TEXT NOT NULL,
    entity_type TEXT,
    entity_id TEXT,
    message TEXT NOT NULL,
    details_json TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log(created_at DESC);

CREATE TABLE IF NOT EXISTS scan_history (
    id TEXT PRIMARY KEY NOT NULL,
    folder_path TEXT NOT NULL,
    started_at INTEGER NOT NULL DEFAULT (unixepoch()),
    finished_at INTEGER,
    files_seen INTEGER NOT NULL DEFAULT 0,
    files_added INTEGER NOT NULL DEFAULT 0,
    files_missing INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
    error_message TEXT
);

CREATE TABLE IF NOT EXISTS backup_history (
    id TEXT PRIMARY KEY NOT NULL,
    backup_path TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    trigger_type TEXT NOT NULL CHECK (trigger_type IN ('automatic', 'manual', 'pre_migration', 'pre_bulk_edit')),
    status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'failed')),
    file_size_bytes INTEGER,
    error_message TEXT
);

CREATE TABLE IF NOT EXISTS bulk_operations (
    id TEXT PRIMARY KEY NOT NULL,
    operation_type TEXT NOT NULL,
    affected_count INTEGER NOT NULL DEFAULT 0,
    changes_json TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('previewed', 'completed', 'rolled_back'))
);

INSERT OR IGNORE INTO app_settings(key, value) VALUES
    ('optimal_activity_reference', '40'),
    ('default_currency', 'EUR'),
    ('backup_retention_count', '20'),
    ('live_scan_enabled', '1');
