-- AlterEnum
ALTER TYPE "RoleCode" ADD VALUE 'CASHIER';

-- AlterEnum
ALTER TYPE "UnitStatus" ADD VALUE 'MISSING';

-- AlterTable
ALTER TABLE "Cliente" ADD COLUMN     "companyName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "ruc" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Compra" ADD COLUMN     "documentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Configuracion" ADD COLUMN     "maxDiscountPercent" DECIMAL(5,2) NOT NULL DEFAULT 10;

-- AlterTable
ALTER TABLE "Garantia" ADD COLUMN     "replacementUnitId" TEXT;

-- AlterTable
ALTER TABLE "Inventario" ADD COLUMN     "minStock" INTEGER;

-- AlterTable
ALTER TABLE "Producto" ADD COLUMN     "color" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "storage" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Sesion" ADD COLUMN     "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Transferencia" ADD COLUMN     "discrepancy" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "discrepancyResolved" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "failedAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lockedUntil" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "HistorialPrecio" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "previousPurchasePrice" DECIMAL(12,2) NOT NULL,
    "purchasePrice" DECIMAL(12,2) NOT NULL,
    "previousSalePrice" DECIMAL(12,2) NOT NULL,
    "salePrice" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HistorialPrecio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SolicitudReposicion" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "resolution" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SolicitudReposicion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConteoInventario" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expected" INTEGER NOT NULL,
    "counted" INTEGER NOT NULL,
    "difference" INTEGER NOT NULL,
    "inventoryVersion" TIMESTAMP(3) NOT NULL,
    "unitIds" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConteoInventario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutorizacionDescuento" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "approverId" TEXT,
    "locationId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "saleId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutorizacionDescuento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Comprobante" (
    "payload" JSONB NOT NULL,
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "series" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT NOT NULL DEFAULT 'Proveedor de facturacion no configurado',
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "providerReference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Comprobante_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HistorialPrecio_productId_createdAt_idx" ON "HistorialPrecio"("productId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AutorizacionDescuento_saleId_key" ON "AutorizacionDescuento"("saleId");

-- CreateIndex
CREATE UNIQUE INDEX "Comprobante_saleId_key" ON "Comprobante"("saleId");

-- CreateIndex
CREATE UNIQUE INDEX "Comprobante_series_number_key" ON "Comprobante"("series", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Garantia_replacementUnitId_key" ON "Garantia"("replacementUnitId");

-- AddForeignKey
ALTER TABLE "Garantia" ADD CONSTRAINT "Garantia_replacementUnitId_fkey" FOREIGN KEY ("replacementUnitId") REFERENCES "UnidadProducto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistorialPrecio" ADD CONSTRAINT "HistorialPrecio_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistorialPrecio" ADD CONSTRAINT "HistorialPrecio_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudReposicion" ADD CONSTRAINT "SolicitudReposicion_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudReposicion" ADD CONSTRAINT "SolicitudReposicion_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudReposicion" ADD CONSTRAINT "SolicitudReposicion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConteoInventario" ADD CONSTRAINT "ConteoInventario_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConteoInventario" ADD CONSTRAINT "ConteoInventario_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConteoInventario" ADD CONSTRAINT "ConteoInventario_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutorizacionDescuento" ADD CONSTRAINT "AutorizacionDescuento_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutorizacionDescuento" ADD CONSTRAINT "AutorizacionDescuento_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutorizacionDescuento" ADD CONSTRAINT "AutorizacionDescuento_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Ubicacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutorizacionDescuento" ADD CONSTRAINT "AutorizacionDescuento_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutorizacionDescuento" ADD CONSTRAINT "AutorizacionDescuento_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Venta"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comprobante" ADD CONSTRAINT "Comprobante_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Venta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

