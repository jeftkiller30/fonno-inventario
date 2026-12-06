BEGIN;

INSERT INTO "Permiso" (id, code)
VALUES ('stock_out_write', 'stock-outs:write')
ON CONFLICT (code) DO NOTHING;

INSERT INTO "PermisoRol" ("roleId", "permissionId")
SELECT role.id, permission.id
FROM "Rol" AS role
CROSS JOIN "Permiso" AS permission
WHERE role.code IN ('GENERAL', 'MANAGER')
  AND permission.code = 'stock-outs:write'
ON CONFLICT DO NOTHING;

COMMIT;
