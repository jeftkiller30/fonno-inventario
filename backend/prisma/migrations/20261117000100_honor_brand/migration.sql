-- Keep the existing identifier when a store already registered this brand.
WITH existing AS (
  SELECT "id" FROM "Marca" WHERE lower(trim("name")) = 'honor'
  ORDER BY ("name" = 'Honor') DESC, "active" DESC, "id"
  LIMIT 1
)
INSERT INTO "Marca" ("id", "name", "active", "updatedAt")
VALUES (COALESCE((SELECT "id" FROM existing), 'brand-honor'), 'Honor', true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE
SET "name" = EXCLUDED."name", "active" = true, "updatedAt" = CURRENT_TIMESTAMP;
