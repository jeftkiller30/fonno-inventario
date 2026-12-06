import assert from "node:assert/strict";
import { test } from "node:test";
import { PassThrough } from "node:stream";
import type { Request, Response } from "express";
import ExcelJS from "exceljs";
import { db } from "../src/config/db.js";
import type { Actor } from "../src/types/auth.js";
import { addMonthlyKardex, getMonthlyKardex, kardexPeriod } from "../src/services/monthly-kardex.js";

test("El kardex conserva el saldo inicial y vincula el IMEI de las salidas por traslado y venta externa", async (t) => {
  const product = { id: "phone", name: "Equipo de prueba", color: "Negro", ram: "8 GB", storage: "256 GB", description: "" };
  const transfer = { number: "TR-001", originId: "warehouse", destinationId: "shop" };
  const unit = {
    id: "unit", productId: product.id, product, locationId: "shop", imei: "001234567890123", imei2: "001234567890124",
    status: "AVAILABLE", createdAt: new Date("2026-10-11T18:00:00Z"),
    transfers: [{ detail: { transfer } }], fromLegacyPurchase: false,
  };
  const unchanged = {
    ...unit, id: "unchanged", imei: "001234567890125", imei2: null,
    locationId: "warehouse", transfers: [],
  };
  const sold = {
    ...unchanged, id: "sold-unit", status: "SOLD", imei: "001234567890126", imei2: "001234567890127",
  };
  const stockOut = {
    productId: product.id, type: "EXTERNAL_SALE_OUT", quantity: -1, reference: "SS-001",
    createdAt: new Date("2026-11-20T18:00:00Z"),
  };
  const stockOutAudit = {
    entityId: stockOut.reference,
    after: { unitId: sold.id, imei: sold.imei, imei2: sold.imei2, externalReference: "B001-0123" },
  };
  const readAudit = async ({ where }: { where: { module: string } }) =>
    where.module === "stock-outs" ? [stockOutAudit] : [];
  const tx = {
    location: { findFirst: async () => ({ name: "Almacén Central" }) },
    inventoryMovement: { findMany: async () => [{
      productId: product.id, type: "TRANSFER_OUT", quantity: -1, reference: transfer.number,
      createdAt: new Date("2026-12-01T03:00:00Z"),
    }, stockOut] },
    productUnit: { findMany: async () => [unit, unchanged, sold] },
    auditLog: { findMany: readAudit },
  };
  const original = db.$transaction;
  (db as { $transaction: unknown }).$transaction = async (read: (client: typeof tx) => Promise<unknown>) => read(tx);
  t.after(() => { db.$transaction = original; });
  const book = new ExcelJS.Workbook();
  const period = kardexPeriod("2026-11");
  const data = await getMonthlyKardex({ role: "GENERAL" } as Actor, "warehouse", period, {});
  const withoutMoves = data.rows.find(row => row.unit.id === unchanged.id)!;
  assert.equal(withoutMoves.opening, 1);
  assert.ok(withoutMoves.columns.every(day => day.balance === 1 && day.entry === 0 && day.exit === 0));
  const stockedBeforeSale = data.rows.find(row => row.unit.id === sold.id)!;
  assert.equal(stockedBeforeSale.opening, 1);
  assert.equal(stockedBeforeSale.columns[18].balance, 1);
  assert.equal(stockedBeforeSale.columns[19].exit, 1);
  assert.equal(stockedBeforeSale.columns[19].balance, 0);
  assert.equal(stockedBeforeSale.columns[29].balance, 0);
  addMonthlyKardex(book, period, data);
  const restored = new ExcelJS.Workbook();
  await restored.xlsx.load(await book.xlsx.writeBuffer());
  const sheet = restored.getWorksheet("Kardex mensual")!;
  assert.equal(sheet.getCell("A1").value, "KARDEX ALMACÉN CENTRAL");
  assert.equal(sheet.views[0].state, "frozen");
  assert.equal(sheet.rowCount, 7);
  const row = sheet.getRow(5);
  assert.equal(row.getCell(4).value, unit.imei);
  assert.equal(row.getCell(5).value, unit.imei2);
  assert.equal(row.getCell(6).value, 1);
  assert.equal(row.getCell(8).value, 1);
  assert.equal(row.getCell(11).value, 1);
  assert.equal(row.getCell(8 + 29 * 3 + 2).value, 1);
  assert.equal(row.getCell(8 + 29 * 3 + 3).value, 0);
  assert.deepEqual(restored.worksheets.map(s => s.name), ["Kardex mensual"]);

  // Run the Excel route as well: the movement preview does not query the
  // separate Stock actual sheet and would miss an invalid inventory sort.
  process.env.JWT_SECRET ||= "kardex-test-secret-for-in-process-validation";
  const { reports } = await import("../src/routes/reports.js");
  const locations = db.location;
  const inventory = db.inventory;
  const movements = db.inventoryMovement;
  const auditLog = db.auditLog;
  const originalMethods = {
    locations: locations.findMany,
    inventory: inventory.findMany,
    inventoryCount: inventory.count,
    movements: movements.findMany,
    movementCount: movements.count,
    auditFindMany: auditLog.findMany,
  };
  t.after(() => {
    locations.findMany = originalMethods.locations;
    inventory.findMany = originalMethods.inventory;
    inventory.count = originalMethods.inventoryCount;
    movements.findMany = originalMethods.movements;
    movements.count = originalMethods.movementCount;
    auditLog.findMany = originalMethods.auditFindMany;
  });
  Object.assign(locations, { findMany: async () => [{ id: "warehouse" }] });
  Object.assign(inventory, {
    findMany: async ({ orderBy }: { orderBy: unknown }) => {
      assert.deepEqual(orderBy, [{ updatedAt: "desc" }, { id: "desc" }]);
      return [{ product: { code: "CEL-1", name: product.name }, location: { name: "Almacén Central" }, available: 1, reserved: 0 }];
    },
    count: async () => 1,
  });
  Object.assign(movements, {
    findMany: async () => [{
      ...stockOut, product: { ...product, code: "CEL-1" }, location: { name: "Almacén Central" },
      user: { name: "Operador" }, balance: 1,
    }],
    count: async () => 1,
  });
  Object.assign(auditLog, { findMany: readAudit });
  const route = reports.stack.find(layer => layer.route?.path === "/:type")?.route;
  assert.ok(route);
  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  stream.on("data", chunk => chunks.push(chunk));
  const response = Object.assign(stream, {
    type: (mime: string) => assert.match(mime, /spreadsheetml/),
    attachment: (filename: string) => assert.equal(filename, "fonno-kardex-celulares-2026-11.xlsx"),
  });
  await route.stack[0].handle({
    actor: { role: "GENERAL" },
    params: { type: "kardex-celulares" },
    query: { month: "2026-11", format: "xlsx" },
  } as unknown as Request, response as unknown as Response, (err: unknown) => { if (err) throw err; });
  const exported = new ExcelJS.Workbook();
  await exported.xlsx.load(Uint8Array.from(Buffer.concat(chunks)).buffer);
  assert.equal(exported.getWorksheet("Stock actual")?.getCell("D2").value, 1);
  assert.deepEqual(exported.worksheets.map(s => s.name), ["Kardex mensual", "Historial de movimientos", "Stock actual"]);
  const history = exported.getWorksheet("Historial de movimientos")!;
  assert.equal(history.getCell("E2").value, "Salida por venta externa");
  assert.equal(history.getCell("F2").value, "SS-001");
  assert.equal(history.getCell("G2").value, "B001-0123");
  assert.equal(history.getCell("H2").value, sold.imei);
  assert.equal(history.getCell("I2").value, sold.imei2);
});
