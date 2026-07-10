ALTER TABLE users ADD COLUMN phone TEXT;
ALTER TABLE users ADD COLUMN owner_status TEXT NOT NULL DEFAULT 'not_applicable';
ALTER TABLE users ADD COLUMN profile_json TEXT;
ALTER TABLE users ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;

ALTER TABLE listings ADD COLUMN published_at INTEGER;
ALTER TABLE listings ADD COLUMN featured INTEGER NOT NULL DEFAULT 0;
ALTER TABLE listings ADD COLUMN price_label TEXT;
ALTER TABLE listings ADD COLUMN deposit_label TEXT;
ALTER TABLE listings ADD COLUMN floor TEXT;
ALTER TABLE listings ADD COLUMN year_built INTEGER;
ALTER TABLE listings ADD COLUMN owner_name TEXT;
ALTER TABLE listings ADD COLUMN owner_initials TEXT;
ALTER TABLE listings ADD COLUMN owner_agency TEXT;
ALTER TABLE listings ADD COLUMN owner_verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE listings ADD COLUMN community_name TEXT;
ALTER TABLE listings ADD COLUMN community_slug TEXT;
ALTER TABLE listings ADD COLUMN community_overview TEXT;
ALTER TABLE listings ADD COLUMN community_advantage TEXT;
ALTER TABLE listings ADD COLUMN house_rules TEXT;
ALTER TABLE listings ADD COLUMN living_advantage TEXT;
ALTER TABLE listings ADD COLUMN lease_protection TEXT;

ALTER TABLE listing_media ADD COLUMN provider TEXT NOT NULL DEFAULT 'r2';
ALTER TABLE listing_media ADD COLUMN provider_id TEXT;
ALTER TABLE listing_media ADD COLUMN visibility TEXT NOT NULL DEFAULT 'private';
ALTER TABLE listing_media ADD COLUMN status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE listing_media ADD COLUMN mime_type TEXT;
ALTER TABLE listing_media ADD COLUMN size_bytes INTEGER;
ALTER TABLE listing_media ADD COLUMN alt_text TEXT;

ALTER TABLE owner_verifications ADD COLUMN submitted_at INTEGER;
ALTER TABLE owner_verifications ADD COLUMN reviewed_by TEXT;
ALTER TABLE owner_verifications ADD COLUMN evidence_hash TEXT;
ALTER TABLE owner_verifications ADD COLUMN expires_at INTEGER;

ALTER TABLE reports ADD COLUMN reviewed_by TEXT;
ALTER TABLE reports ADD COLUMN resolution_note TEXT;
ALTER TABLE reports ADD COLUMN resolved_at INTEGER;

ALTER TABLE marketing_banners ADD COLUMN image_url TEXT;
ALTER TABLE marketing_banners ADD COLUMN dismiss_key TEXT;

CREATE TABLE IF NOT EXISTS listing_pricing (
  id TEXT PRIMARY KEY NOT NULL,
  listing_id TEXT NOT NULL UNIQUE,
  currency TEXT NOT NULL DEFAULT 'GBP',
  monthly_rent INTEGER,
  deposit_amount INTEGER,
  deposit_months REAL,
  agency_fee INTEGER,
  service_fee INTEGER,
  utilities_note TEXT,
  contract_terms TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS verification_documents (
  id TEXT PRIMARY KEY NOT NULL,
  verification_id TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  delete_after INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS listing_highlights (
  id TEXT PRIMARY KEY NOT NULL,
  listing_id TEXT NOT NULL,
  tag TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  approved_by TEXT,
  approved_at INTEGER,
  created_at INTEGER NOT NULL,
  UNIQUE(listing_id, tag)
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key TEXT PRIMARY KEY NOT NULL,
  actor_id TEXT NOT NULL,
  route TEXT NOT NULL,
  response_json TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_outbox (
  id TEXT PRIMARY KEY NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at INTEGER NOT NULL,
  processed_at INTEGER
);

CREATE INDEX IF NOT EXISTS listings_public_sort_idx ON listings(status, featured DESC, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS listings_category_mode_idx ON listings(status, category, transaction_mode, price);
CREATE INDEX IF NOT EXISTS listing_media_listing_idx ON listing_media(listing_id, visibility, status, sort_order);
CREATE INDEX IF NOT EXISTS verification_documents_verification_idx ON verification_documents(verification_id, status);
CREATE INDEX IF NOT EXISTS notification_outbox_status_idx ON notification_outbox(status, created_at);

CREATE TRIGGER IF NOT EXISTS listings_search_ai AFTER INSERT ON listings BEGIN
  INSERT INTO listing_search(listing_id, title, address, location, description, features)
  VALUES (new.id, new.title, COALESCE(new.address, ''), COALESCE(new.location, ''), COALESCE(new.description, ''), COALESCE(new.features_json, ''));
END;

CREATE TRIGGER IF NOT EXISTS listings_search_au AFTER UPDATE ON listings BEGIN
  DELETE FROM listing_search WHERE listing_id = old.id;
  INSERT INTO listing_search(listing_id, title, address, location, description, features)
  VALUES (new.id, new.title, COALESCE(new.address, ''), COALESCE(new.location, ''), COALESCE(new.description, ''), COALESCE(new.features_json, ''));
END;

CREATE TRIGGER IF NOT EXISTS listings_search_ad AFTER DELETE ON listings BEGIN
  DELETE FROM listing_search WHERE listing_id = old.id;
END;

INSERT INTO listing_search(listing_id, title, address, location, description, features)
SELECT l.id, l.title, COALESCE(l.address, ''), COALESCE(l.location, ''), COALESCE(l.description, ''), COALESCE(l.features_json, '')
FROM listings l
WHERE NOT EXISTS (SELECT 1 FROM listing_search s WHERE s.listing_id = l.id);
