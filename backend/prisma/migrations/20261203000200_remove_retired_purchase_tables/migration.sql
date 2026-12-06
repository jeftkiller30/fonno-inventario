BEGIN;

LOCK TABLE "Compra", "DetalleCompra", "DevolucionProveedor", "UnidadDevolucionProveedor",
  "HistorialPrecio", "RestablecimientoContrasena", "UnidadProducto", "MovimientoInventario"
  IN ACCESS EXCLUSIVE MODE;

ALTER TABLE "UnidadProducto" ADD COLUMN "fromLegacyPurchase" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "MovimientoInventario" ADD COLUMN "legacyUnitIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

UPDATE "UnidadProducto" SET "fromLegacyPurchase" = true WHERE "purchaseDetailId" IS NOT NULL;

-- Preserve the IMEI associations the monthly Kardex used to read from purchases.
WITH purchase_units AS (
  SELECT movement.id, array_agg(DISTINCT unit.id ORDER BY unit.id) AS units
  FROM "MovimientoInventario" AS movement
  JOIN "Compra" AS purchase ON purchase.number = movement.reference
  JOIN "DetalleCompra" AS detail ON detail."purchaseId" = purchase.id
  JOIN "UnidadProducto" AS unit ON unit."purchaseDetailId" = detail.id AND unit."productId" = movement."productId"
  WHERE movement.type = 'PURCHASE'
  GROUP BY movement.id
), returned_units AS (
  SELECT movement.id, array_agg(DISTINCT unit.id ORDER BY unit.id) AS units
  FROM "MovimientoInventario" AS movement
  JOIN "Compra" AS purchase ON purchase.number = movement.reference AND purchase."locationId" = movement."locationId"
  JOIN "DevolucionProveedor" AS returned ON returned."purchaseId" = purchase.id AND returned."createdAt" = movement."createdAt"
  JOIN "UnidadDevolucionProveedor" AS association ON association."returnId" = returned.id
  JOIN "UnidadProducto" AS unit ON unit.id = association."unitId" AND unit."productId" = movement."productId"
  WHERE movement.type = 'SUPPLIER_RETURN'
  GROUP BY movement.id
), legacy_units AS (
  SELECT * FROM purchase_units
  UNION ALL
  SELECT * FROM returned_units
)
UPDATE "MovimientoInventario" AS movement
SET "legacyUnitIds" = legacy.units
FROM legacy_units AS legacy
WHERE movement.id = legacy.id;

DELETE FROM "PermisoRol" WHERE "permissionId" IN (
  SELECT id FROM "Permiso" WHERE split_part(code, ':', 1) = 'purchases'
);
DELETE FROM "Permiso" WHERE split_part(code, ':', 1) = 'purchases';

ALTER TABLE "UnidadProducto" DROP COLUMN "purchaseDetailId";
DROP TABLE "UnidadDevolucionProveedor";
DROP TABLE "DevolucionProveedor";
DROP TABLE "DetalleCompra";
DROP TABLE "Compra";
DROP TABLE "HistorialPrecio";
DROP TABLE "RestablecimientoContrasena";

COMMIT;
