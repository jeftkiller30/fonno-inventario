import { test } from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/config/db.js";
import { save } from "../src/services/catalog.js";
import { schemas } from "../src/validators/schemas.js";
import type { Actor } from "../src/types/auth.js";

test("Registro inicial: accesorios por cantidad y celulares por IMEI", async () => {
  const actor = { id: "admin", role: "GENERAL", permissions: [] } as unknown as Actor;
  const base = { code: "TEST", name: "Producto", categoryId: "category", brandId: "brand", purchasePrice: 25, minStock: 5 };
  const original = db.$transaction;
  let product: any, balance = 0;
  const units: any[] = [], movements: any[] = [];
  const tx: any = {
    product: { create: async ({ data }: any) => { product = { id: "product", ...data }; return product; }, findUniqueOrThrow: async () => product },
    brand: { findUnique: async ({ where }: any) => ({ name: where.id === "jbl" ? "JBL" : "Samsung" }) },
    location: { findFirst: async ({ where }: any) => where.id === "warehouse" ? { id: "warehouse", kind: "WAREHOUSE" } : null, findMany: async () => [{ id: "warehouse" }] },
    productUnit: { findFirst: async () => null, create: async ({ data }: any) => units.push(data) },
    inventory: {
      createMany: async () => {},
      upsert: async () => ({ id: "stock", available: balance, reserved: 0 }),
      update: async ({ data }: any) => ({ id: "stock", available: balance += data.available.increment, reserved: 0 }),
    },
    inventoryMovement: { create: async ({ data }: any) => movements.push(data) },
    auditLog: { create: async () => ({}) }, notification: { create: async () => ({}) },
  };
  (db as any).$transaction = async (fn: any) => fn(tx);
  try {
    await save(actor, "products", undefined, { ...base, brandId: "jbl", serialized: false, initialQuantity: 25, initialLocationId: "warehouse" });
    assert.equal(balance, 25);
    assert.equal(units.length, 0);
    assert.equal(movements[0].quantity, 25);
    assert.equal(movements[0].type, "INITIAL_RECEIPT");
    assert.equal(product.initialQuantity, undefined);
    assert.equal(product.model, "");
    await save(actor, "products", undefined, { ...base, model: "A55", color: "Negro", ram: "8 GB", storage: "128 GB", serialized: true, initialImei: "123456789012345", initialLocationId: "warehouse" });
    assert.equal(product.ram, "8 GB");
    assert.equal(product.storage, "128 GB");
    assert.equal(balance, 26);
    assert.equal(units.length, 1);
    assert.equal(units[0].imei, "123456789012345");
    await assert.rejects(
      save(actor, "products", undefined, { ...base, brandId: "jbl", model: "Modelo", color: "Negro", storage: "128 GB", serialized: true, initialImei: "123456789012346", initialLocationId: "warehouse" }),
      /JBL solo está disponible para accesorios/,
    );
    await assert.rejects(save(actor, "products", undefined, { ...base, serialized: false, initialQuantity: 2, initialLocationId: "store" }));
    await assert.rejects(save(actor, "products", undefined, { ...base, serialized: false, initialImei: "123456789012345" }));
    await assert.rejects(save(actor, "products", undefined, { ...base, serialized: true, initialQuantity: 2 }));
    assert.equal(balance, 26);
    for (const quantity of [-1, 1.5, 100001]) assert.equal(schemas.products.shape.initialQuantity.safeParse(quantity).success, false);
  } finally { db.$transaction = original; await db.$disconnect(); }
});
