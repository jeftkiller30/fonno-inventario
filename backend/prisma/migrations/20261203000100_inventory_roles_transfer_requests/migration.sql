BEGIN;

INSERT INTO "Rol" (id, code, name)
VALUES ('inventory_seller', 'SELLER', 'Vendedor')
ON CONFLICT (code) DO NOTHING;

UPDATE "Sesion" AS session
SET revoked = true
FROM "Usuario" AS account
JOIN "Rol" AS role ON role.id = account."roleId"
WHERE session."userId" = account.id AND role.code = 'CASHIER';

UPDATE "Usuario" AS account
SET "roleId" = seller.id, "updatedAt" = CURRENT_TIMESTAMP
FROM "Rol" AS cashier, "Rol" AS seller
WHERE account."roleId" = cashier.id AND cashier.code = 'CASHIER' AND seller.code = 'SELLER';

DELETE FROM "PermisoRol" WHERE "roleId" IN (SELECT id FROM "Rol" WHERE code = 'CASHIER');
DELETE FROM "Rol" WHERE code = 'CASHIER';

ALTER TYPE "RoleCode" RENAME TO "RoleCode_old";
CREATE TYPE "RoleCode" AS ENUM ('GENERAL', 'WAREHOUSE', 'MANAGER', 'SELLER');
ALTER TABLE "Rol" ALTER COLUMN code TYPE "RoleCode" USING code::text::"RoleCode";
DROP TYPE "RoleCode_old";

INSERT INTO "Permiso" (id, code)
VALUES ('inventory_transfer_receive', 'transfers:receive')
ON CONFLICT (code) DO NOTHING;

INSERT INTO "PermisoRol" ("roleId", "permissionId")
SELECT role.id, permission.id
FROM "Rol" AS role CROSS JOIN "Permiso" AS permission
WHERE role.code = 'SELLER' AND permission.code = 'transfers:receive'
ON CONFLICT DO NOTHING;

ALTER TABLE "Transferencia" DROP CONSTRAINT transfer_status;
ALTER TABLE "Transferencia" ADD CONSTRAINT transfer_status
CHECK (status IN ('REQUESTED', 'PENDING', 'SENT', 'RECEIVED', 'REJECTED', 'CANCELLED'));

ALTER TABLE "Configuracion" ALTER COLUMN "allowStoreTransfers" SET DEFAULT true;
UPDATE "Configuracion" SET "allowStoreTransfers" = true WHERE id = 'company';

COMMIT;
