-- Keep the identifier of a JBL record already used by the inventory.
WITH existing AS (
  SELECT "id" FROM "Marca" WHERE lower(trim("name")) = 'jbl'
  ORDER BY ("name" = 'JBL') DESC, "active" DESC, "id"
  LIMIT 1
)
INSERT INTO "Marca" ("id", "name", "active", "updatedAt")
VALUES (COALESCE((SELECT "id" FROM existing), gen_random_uuid()::text), 'JBL', true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO UPDATE
SET "name" = EXCLUDED."name", "active" = true, "updatedAt" = CURRENT_TIMESTAMP
WHERE "Marca"."name" <> 'JBL' OR NOT "Marca"."active";
