BEGIN;

INSERT INTO "Permiso" (id, code)
VALUES
  ('transfer_operational_read', 'transfers:read'),
  ('transfer_operational_write', 'transfers:write')
ON CONFLICT (code) DO NOTHING;

INSERT INTO "PermisoRol" ("roleId", "permissionId")
SELECT r.id, p.id
FROM "Rol" AS r
CROSS JOIN "Permiso" AS p
WHERE r.code IN ('WAREHOUSE', 'MANAGER', 'SELLER', 'CASHIER')
  AND p.code IN ('transfers:read', 'transfers:write', 'inventory:read', 'product-units:read')
ON CONFLICT DO NOTHING;

COMMIT;
