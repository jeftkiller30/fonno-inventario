-- CreateTable
CREATE TABLE "SaleUnit" (
    "saleDetailId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,

    CONSTRAINT "SaleUnit_pkey" PRIMARY KEY ("saleDetailId","unitId")
);

-- AddForeignKey
ALTER TABLE "SaleUnit" ADD CONSTRAINT "SaleUnit_saleDetailId_fkey" FOREIGN KEY ("saleDetailId") REFERENCES "SaleDetail"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleUnit" ADD CONSTRAINT "SaleUnit_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "ProductUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


INSERT INTO "SaleUnit" ("saleDetailId", "unitId") SELECT "saleDetailId", id FROM "ProductUnit" WHERE "saleDetailId" IS NOT NULL ON CONFLICT DO NOTHING;
