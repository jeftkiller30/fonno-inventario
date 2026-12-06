-- Ejecutar únicamente después del respaldo completo.
BEGIN;
LOCK TABLE "Cliente", "Venta", "DetalleVenta", "Pago", "Reserva", "Devolucion", "Garantia", "UnidadVenta", "AutorizacionDescuento", "Comprobante", "Inventario", "UnidadProducto" IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "Reserva" WHERE status = 'ACTIVE') OR EXISTS (SELECT 1 FROM "Inventario" WHERE reserved <> 0) OR EXISTS (SELECT 1 FROM "UnidadProducto" WHERE status = 'RESERVED') THEN
    RAISE EXCEPTION 'Hay reservas activas; deben resolverse antes de retirar ventas.';
  END IF;
END $$;
DELETE FROM "PermisoRol" WHERE "permissionId" IN (SELECT id FROM "Permiso" WHERE split_part(code, ':', 1) IN ('sales','payments','customers','reservations','returns','warranties','discount-requests','invoices'));
DELETE FROM "Permiso" WHERE split_part(code, ':', 1) IN ('sales','payments','customers','reservations','returns','warranties','discount-requests','invoices');
-- DropForeignKey
ALTER TABLE "UnidadProducto" DROP CONSTRAINT "ProductUnit_saleDetailId_fkey";

-- DropForeignKey
ALTER TABLE "Venta" DROP CONSTRAINT "Sale_customerId_fkey";

-- DropForeignKey
ALTER TABLE "Venta" DROP CONSTRAINT "Sale_locationId_fkey";

-- DropForeignKey
ALTER TABLE "Venta" DROP CONSTRAINT "Sale_userId_fkey";

-- DropForeignKey
ALTER TABLE "DetalleVenta" DROP CONSTRAINT "SaleDetail_saleId_fkey";

-- DropForeignKey
ALTER TABLE "DetalleVenta" DROP CONSTRAINT "SaleDetail_productId_fkey";

-- DropForeignKey
ALTER TABLE "Pago" DROP CONSTRAINT "Payment_saleId_fkey";

-- DropForeignKey
ALTER TABLE "Reserva" DROP CONSTRAINT "Reservation_customerId_fkey";

-- DropForeignKey
ALTER TABLE "Reserva" DROP CONSTRAINT "Reservation_unitId_fkey";

-- DropForeignKey
ALTER TABLE "Reserva" DROP CONSTRAINT "Reservation_locationId_fkey";

-- DropForeignKey
ALTER TABLE "Reserva" DROP CONSTRAINT "Reservation_userId_fkey";

-- DropForeignKey
ALTER TABLE "Reserva" DROP CONSTRAINT "Reservation_saleId_fkey";

-- DropForeignKey
ALTER TABLE "Devolucion" DROP CONSTRAINT "Return_saleDetailId_fkey";

-- DropForeignKey
ALTER TABLE "Devolucion" DROP CONSTRAINT "Return_saleId_fkey";

-- DropForeignKey
ALTER TABLE "Devolucion" DROP CONSTRAINT "Return_unitId_fkey";

-- DropForeignKey
ALTER TABLE "Devolucion" DROP CONSTRAINT "Return_userId_fkey";

-- DropForeignKey
ALTER TABLE "Garantia" DROP CONSTRAINT "Garantia_replacementUnitId_fkey";

-- DropForeignKey
ALTER TABLE "Garantia" DROP CONSTRAINT "Warranty_saleDetailId_fkey";

-- DropForeignKey
ALTER TABLE "Garantia" DROP CONSTRAINT "Warranty_saleId_fkey";

-- DropForeignKey
ALTER TABLE "Garantia" DROP CONSTRAINT "Warranty_unitId_fkey";

-- DropForeignKey
ALTER TABLE "Garantia" DROP CONSTRAINT "Warranty_userId_fkey";

-- DropForeignKey
ALTER TABLE "UnidadVenta" DROP CONSTRAINT "SaleUnit_saleDetailId_fkey";

-- DropForeignKey
ALTER TABLE "UnidadVenta" DROP CONSTRAINT "SaleUnit_unitId_fkey";

-- DropForeignKey
ALTER TABLE "AutorizacionDescuento" DROP CONSTRAINT "AutorizacionDescuento_userId_fkey";

-- DropForeignKey
ALTER TABLE "AutorizacionDescuento" DROP CONSTRAINT "AutorizacionDescuento_approverId_fkey";

-- DropForeignKey
ALTER TABLE "AutorizacionDescuento" DROP CONSTRAINT "AutorizacionDescuento_locationId_fkey";

-- DropForeignKey
ALTER TABLE "AutorizacionDescuento" DROP CONSTRAINT "AutorizacionDescuento_customerId_fkey";

-- DropForeignKey
ALTER TABLE "AutorizacionDescuento" DROP CONSTRAINT "AutorizacionDescuento_saleId_fkey";

-- DropForeignKey
ALTER TABLE "Comprobante" DROP CONSTRAINT "Comprobante_saleId_fkey";

-- AlterTable
ALTER TABLE "UnidadProducto" DROP COLUMN "saleDetailId";

-- DropTable
DROP TABLE "Cliente";

-- DropTable
DROP TABLE "Venta";

-- DropTable
DROP TABLE "DetalleVenta";

-- DropTable
DROP TABLE "Pago";

-- DropTable
DROP TABLE "Reserva";

-- DropTable
DROP TABLE "Devolucion";

-- DropTable
DROP TABLE "Garantia";

-- DropTable
DROP TABLE "UnidadVenta";

-- DropTable
DROP TABLE "AutorizacionDescuento";

-- DropTable
DROP TABLE "Comprobante";
COMMIT;
