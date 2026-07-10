DROP TRIGGER IF EXISTS listings_search_ai;
DROP TRIGGER IF EXISTS listings_search_au;
DROP TRIGGER IF EXISTS listings_search_ad;
DROP TABLE IF EXISTS listing_search;

CREATE VIRTUAL TABLE listing_search USING fts5(listing_id UNINDEXED, title, address, location, community, description, features, tags);

CREATE TRIGGER listings_search_ai AFTER INSERT ON listings BEGIN
  INSERT INTO listing_search(listing_id, title, address, location, community, description, features, tags)
  SELECT new.id, new.title, COALESCE(new.address, ''), COALESCE(new.location, ''), COALESCE((SELECT name FROM communities WHERE id = new.community_id), ''), COALESCE(new.description, ''), COALESCE(new.features_json, ''), COALESCE(new.tags_json, '');
END;

CREATE TRIGGER listings_search_au AFTER UPDATE ON listings BEGIN
  DELETE FROM listing_search WHERE listing_id = old.id;
  INSERT INTO listing_search(listing_id, title, address, location, community, description, features, tags)
  SELECT new.id, new.title, COALESCE(new.address, ''), COALESCE(new.location, ''), COALESCE((SELECT name FROM communities WHERE id = new.community_id), ''), COALESCE(new.description, ''), COALESCE(new.features_json, ''), COALESCE(new.tags_json, '');
END;

CREATE TRIGGER listings_search_ad AFTER DELETE ON listings BEGIN
  DELETE FROM listing_search WHERE listing_id = old.id;
END;

INSERT INTO listing_search(listing_id, title, address, location, community, description, features, tags)
SELECT l.id, l.title, COALESCE(l.address, ''), COALESCE(l.location, ''), COALESCE(c.name, ''), COALESCE(l.description, ''), COALESCE(l.features_json, ''), COALESCE(l.tags_json, '')
FROM listings l LEFT JOIN communities c ON c.id = l.community_id;
