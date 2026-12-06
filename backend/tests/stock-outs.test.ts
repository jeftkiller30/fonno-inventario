import assert from "node:assert/strict";
import { test } from "node:test";
import type { Prisma } from "@prisma/client";
import { db, type Tx } from "../src/config/db.js";
import { readStockOutDetails } from "../src/services/stock-out-history.js";
import { createStockOut, listStockOutUnits } from "../src/services/stock-outs.js";
import type { Actor } from "../src/types/auth.js";

test("Salida por IMEI 2 descuenta una unidad y rechaza un segundo registro por IMEI 1", async (t) => {
  const actor = { id: "seller", role: "MANAGER", locationId: "store", permissions: ["inventory:write"] } as Actor;
  const location = { id: "store", name: "Tienda" };
  const product = { id: "phone", name: "Celular", model: "Modelo", color: "Negro", ram: "8 GB", storage: "128 GB", active: true, serialized: true, minStock: 0 };
  const unit = { id: "unit", imei: "001234567890123", imei2: "001234567890124", status: "AVAILABLE", product };
  const stock = { id: "inventory", available: 2, reserved: 0, minStock: null };
  const movements: Prisma.InventoryMovementUncheckedCreateInput[] = [];
  const logs: Prisma.AuditLogUncheckedCreateInput[] = [];
  const tx = {
    location: { findFirst: async ({ where }: { where: Prisma.LocationWhereInput }) => {
      assert.equal(where.id, location.id);
      assert.equal(where.active, true);
      assert.deepEqual(where.kind, { in: ["STORE", "WAREHOUSE"] });
      return location;
    } },
    productUnit: {
      findMany: async ({ where }: { where: Prisma.ProductUnitWhereInput }) => {
        assert.equal(where.locationId, location.id);
        const imei = where.OR?.[0].imei;
        assert.equal(where.OR?.[1].imei2, imei);
        return [unit.imei, unit.imei2].includes(String(imei)) ? [unit] : [];
      },
      updateMany: async ({ where, data }: { where: Prisma.ProductUnitWhereInput; data: Prisma.ProductUnitUpdateManyMutationInput }) => {
        assert.deepEqual(where.id, { in: [unit.id] });
        assert.equal(where.locationId, location.id);
        assert.equal(where.productId, product.id);
        assert.equal(where.status, unit.status);
        unit.status = String(data.status);
        return { count: 1 };
      },
    },
    inventory: {
      findUnique: async () => ({ available: stock.available }),
      upsert: async () => ({ ...stock }),
      update: async ({ data }: { data: { available: { increment: number }; reserved: { increment: number } } }) => {
        stock.available += data.available.increment;
        stock.reserved += data.reserved.increment;
        return { ...stock };
      },
    },
    inventoryMovement: { create: async ({ data }: { data: Prisma.InventoryMovementUncheckedCreateInput }) => movements.push(data) },
    product: { findUniqueOrThrow: async () => product },
    auditLog: { create: async ({ data }: { data: Prisma.AuditLogUncheckedCreateInput }) => logs.push(data) },
    notification: { create: async () => assert.fail("Hay stock suficiente.") },
    setting: { findUnique: async () => ({ documentPrefix: "FONNO" }) },
    $queryRaw: async () => [{ value: 27n }],
  };
  const original = db.$transaction;
  (db as { $transaction: unknown }).$transaction = async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx);
  t.after(() => { db.$transaction = original; });
  const input = { locationId: location.id, imei: unit.imei2, unitId: unit.id, externalReference: "B001-00026" };
  await assert.rejects(createStockOut(actor, { ...input, locationId: "other" }), { status: 403 });
  await assert.rejects(createStockOut(actor, { ...input, unitId: "stale-preview" }), { status: 409 });
  assert.equal(stock.available, 2);
  const result = await createStockOut(actor, input);
  assert.deepEqual(result, { number: "FONNO-SS-0000027", balance: 1 });
  assert.equal(unit.status, "SOLD");
  await assert.rejects(createStockOut(actor, { ...input, imei: unit.imei }), { status: 409 });
  assert.equal(stock.available, 1);
  assert.deepEqual(movements, [{
    productId: product.id, locationId: location.id, userId: actor.id, quantity: -1, balance: 1,
    type: "EXTERNAL_SALE_OUT", reference: result.number,
  }]);
  const record = logs.find((log) => log.module === "stock-outs");
  assert.equal(record?.entityId, result.number);
  assert.deepEqual(record?.after, {
    unitId: unit.id, imei: unit.imei, imei2: unit.imei2, externalReference: input.externalReference,
    productId: product.id, quantity: 1, locationId: location.id, reason: "Venta externa",
  });
});

test("La salida de accesorios valida el stock y guarda cantidad y comprobante sin IMEI", async (t) => {
  const actor = { id: "keeper", role: "MANAGER", locationId: "store" } as Actor;
  const product = { id: "accessory", active: true, serialized: false, minStock: 1 };
  const stock = { id: "inventory", available: 5, reserved: 2, minStock: null };
  const movements: Prisma.InventoryMovementUncheckedCreateInput[] = [];
  const logs: Prisma.AuditLogUncheckedCreateInput[] = [];
  const tx = {
    location: { findFirst: async () => ({ id: "store", name: "Tienda" }) },
    product: {
      findUnique: async ({ where }: { where: Prisma.ProductWhereUniqueInput }) =>
        where.id === "phone" ? { ...product, id: "phone", serialized: true } : product,
      findUniqueOrThrow: async () => product,
    },
    inventory: {
      findUnique: async ({ where }: { where: Prisma.InventoryWhereUniqueInput }) => {
        assert.deepEqual(where.productId_locationId, { productId: product.id, locationId: "store" });
        return { available: stock.available };
      },
      upsert: async () => ({ ...stock }),
      update: async ({ data }: { data: { available: { increment: number }; reserved: { increment: number } } }) => {
        stock.available += data.available.increment;
        stock.reserved += data.reserved.increment;
        return { ...stock };
      },
    },
    inventoryMovement: {
      create: async ({ data }: { data: Prisma.InventoryMovementUncheckedCreateInput }) => movements.push(data),
    },
    auditLog: {
      create: async ({ data }: { data: Prisma.AuditLogUncheckedCreateInput }) => logs.push(data),
      findMany: async () => logs.filter((log) => log.module === "stock-outs"),
    },
    notification: { create: async () => assert.fail("Hay stock suficiente.") },
    setting: { findUnique: async () => ({ documentPrefix: "FONNO" }) },
    $queryRaw: async () => [{ value: 28n }],
  };
  const original = db.$transaction;
  (db as { $transaction: unknown }).$transaction = async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx);
  t.after(() => { db.$transaction = original; });

  const input = { locationId: "store", productId: product.id, quantity: 3, externalReference: "B001-00027" };
  await assert.rejects(createStockOut(actor, { ...input, productId: "phone" }), { status: 409 });
  await assert.rejects(createStockOut(actor, { ...input, quantity: 6 }), { status: 409 });
  await assert.rejects(createStockOut(actor, { ...input, quantity: 1.5 }), { status: 400 });
  assert.equal(movements.length, 0);
  assert.equal(logs.length, 0);
  assert.equal(stock.available, 5);

  const result = await createStockOut(actor, input);
  assert.deepEqual(result, { number: "FONNO-SS-0000028", balance: 2 });
  assert.equal(stock.reserved, 2);
  assert.deepEqual(movements, [{
    productId: product.id, locationId: input.locationId, userId: actor.id, quantity: -3, balance: 2,
    type: "EXTERNAL_SALE_OUT", reference: result.number,
  }]);
  assert.deepEqual(logs.find((log) => log.module === "stock-outs")?.after, {
    productId: product.id, quantity: 3, unitId: null, imei: null, imei2: null,
    externalReference: input.externalReference, locationId: input.locationId, reason: "Venta externa",
  });
  const details = await readStockOutDetails(tx as unknown as Pick<Tx, "auditLog">, [result.number]);
  assert.deepEqual(details.get(result.number), {
    unitId: null, imei: null, imei2: null, externalReference: input.externalReference,
  });
});

test("Seleccionar un modelo lista únicamente sus IMEI disponibles en la tienda y pagina el resultado", async (t) => {
  const actor = { id: "keeper", role: "MANAGER", locationId: "store" } as Actor;
  const filters = { locationId: "store", productId: "phone", page: 2, limit: 1 };
  const unit = { id: "unit-2", imei: "001234567890123", imei2: "001234567890124" };
  const where = { locationId: "store", productId: "phone", status: "AVAILABLE" };
  let activeModel = true;
  let exhausted = false;
  const tx = {
    location: {
      findFirst: async (query: Prisma.LocationFindFirstArgs) => {
        assert.deepEqual(query.where, { id: "store", active: true, kind: { in: ["STORE", "WAREHOUSE"] } });
        return { id: "store", name: "Tienda" };
      },
    },
    product: {
      findFirst: async (query: Prisma.ProductFindFirstArgs) => {
        assert.deepEqual(query.where, { id: "phone", active: true, serialized: true });
        return activeModel ? { id: "phone" } : null;
      },
    },
    productUnit: {
      findMany: async (query: Prisma.ProductUnitFindManyArgs) => {
        assert.deepEqual(query, {
          where,
          select: { id: true, imei: true, imei2: true },
          orderBy: [{ imei: "asc" }, { id: "asc" }],
          take: 1,
          skip: 1,
        });
        return exhausted ? [] : [unit];
      },
      count: async (query: Prisma.ProductUnitCountArgs) => {
        assert.deepEqual(query, { where });
        return exhausted ? 0 : 2;
      },
    },
  };
  const original = db.$transaction;
  (db as { $transaction: unknown }).$transaction = async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx);
  t.after(() => { db.$transaction = original; });

  await assert.rejects(listStockOutUnits(actor, { ...filters, locationId: "other-store" }), { status: 403 });
  assert.deepEqual(await listStockOutUnits(actor, filters), { data: [unit], page: 2, limit: 1, total: 2 });
  exhausted = true;
  assert.deepEqual(await listStockOutUnits(actor, filters), { data: [], page: 2, limit: 1, total: 0 });
  activeModel = false;
  await assert.rejects(listStockOutUnits(actor, filters), { status: 404 });
});
