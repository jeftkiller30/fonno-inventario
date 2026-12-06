import type ExcelJS from "exceljs";
import type { Prisma } from "@prisma/client";
import { db } from "../config/db.js";
import type { Actor } from "../types/auth.js";
import { check } from "../utils/errors.js";
import { locationAccess, scoped } from "./access.js";
import { movementLabel } from "./stock.js";
import { externalSaleOut, readStockOutDetails } from "./stock-out-history.js";

const lima = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima", dateStyle: "short" });
const transferTypes = ["TRANSFER_OUT", "TRANSFER_IN", "TRANSFER_REVERT"];

export function kardexPeriod(month: unknown) {
  check(typeof month === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(month), "Seleccione un mes válido.");
  const first = month + "-01";
  const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).toISOString().slice(0, 10);
  return { month, first, last, days: Number(last.slice(8)), start: new Date(first + "T00:00:00-05:00") };
}

type Period = ReturnType<typeof kardexPeriod>;
type Filters = { productId?: string; categoryId?: string; brandId?: string };
type Change = { day: string; in: string[]; out: string[]; reference: string };
type Daily = { entry: number; exit: number; balance: number | null; references: string[] };

// Reverse the ledger from the current state so a transfer received in another
// month does not change the stock shown for the selected month.
export function rewindUnit(present: boolean, changes: Change[], id: string, period: Period, uncertainThrough?: string) {
  const days = new Map<string, Daily>();
  for (const change of changes) {
    const entry = change.in.includes(id);
    const exit = change.out.includes(id);
    if (!entry && !exit) continue;
    const day = days.get(change.day) ?? { entry: 0, exit: 0, balance: null, references: [] };
    day.entry += Number(entry);
    day.exit += Number(exit);
    if (change.reference) day.references.push(change.reference);
    days.set(change.day, day);
  }
  const columns: Daily[] = [];
  for (let day = period.days; day >= 1; day--) {
    const date = period.month + "-" + String(day).padStart(2, "0");
    const data = days.get(date) ?? { entry: 0, exit: 0, balance: null, references: [] };
    columns.unshift({ ...data, balance: uncertainThrough && date < uncertainThrough ? null : Number(present) });
    // Same-day transfers may include both entry and exit, even repeatedly.
    if (data.entry !== data.exit) present = data.exit > data.entry;
  }
  return { opening: uncertainThrough ? null : Number(present), columns };
}

async function readMonthly(a: Actor, locationId: string, period: Period, filters: Filters) {
  locationAccess(a, locationId);
  const product: Prisma.ProductWhereInput = {
    serialized: true, id: filters.productId, categoryId: filters.categoryId, brandId: filters.brandId,
  };
  return db.$transaction(async (tx) => {
    const location = await tx.location.findFirst({ where: { id: locationId, kind: { in: ["STORE", "WAREHOUSE"] } } });
    check(location, "Seleccione una tienda o almacén válido.", 404);
    const movements = await tx.inventoryMovement.findMany({
      where: { locationId, product, createdAt: { gte: period.start } },
      select: { id: true, type: true, quantity: true, reference: true, productId: true, createdAt: true, legacyUnitIds: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 10001,
    });
    check(movements.length <= 10000, "El historial supera 10 000 movimientos. Filtre por producto o marca.");
    const references = (types: string[]) => [...new Set(movements.filter(m => types.includes(m.type)).map(m => m.reference))];
    const transfer = {
      number: { in: references(transferTypes) },
      OR: [{ originId: locationId }, { destinationId: locationId }],
    };
    const [units, counts, stockOuts] = await Promise.all([
      tx.productUnit.findMany({
        where: { product, OR: [
          { locationId },
          { transfers: { some: { detail: { transfer } } } },
        ] },
        include: {
          product: { select: { name: true, color: true, ram: true, storage: true, description: true } },
          transfers: { where: { detail: { transfer } }, select: { detail: { select: { transfer: { select: { number: true, originId: true, destinationId: true } } } } } },
        },
        orderBy: [{ product: { name: "asc" } }, { imei: "asc" }],
        take: 10001,
      }),
      tx.auditLog.findMany({
        where: { module: "stock-counts", action: "CONFIRM", entityId: { in: references(["PHYSICAL_COUNT"]) } },
        select: { entityId: true, before: true, after: true },
      }),
      readStockOutDetails(tx, references([externalSaleOut])),
    ]);
    check(units.length <= 10000, "El kardex supera 10 000 equipos. Filtre por producto o marca.");
    return { location, movements, units, counts, stockOuts };
  }, { isolationLevel: "RepeatableRead", timeout: 20000 });
}

function auditUnitIds(value: Prisma.JsonValue): string[] | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return;
  const ids = value.availableUnitIds;
  if (Array.isArray(ids) && ids.every((id): id is string => typeof id === "string")) return ids;
}

export async function monthlyKardexLocations(a: Actor, locationId?: string) {
  if (locationId) {
    locationAccess(a, locationId);
    return [locationId];
  }
  const locations = await db.location.findMany({
    where: {
      active: true,
      kind: { in: ["STORE", "WAREHOUSE"] },
      ...(scoped(a) ? { id: a.locationId ?? "none" } : {}),
    },
    select: { id: true },
    orderBy: [{ kind: "asc" }, { name: "asc" }, { id: "asc" }],
  });
  return locations.map(location => location.id);
}

export async function getMonthlyKardex(a: Actor, locationId: string, period: Period, filters: Filters) {
  const { location, movements, units, counts, stockOuts } = await readMonthly(a, locationId, period, filters);
  const byProduct = new Map<string, typeof units>();
  for (const unit of units) {
    const group = byProduct.get(unit.productId) ?? [];
    group.push(unit);
    byProduct.set(unit.productId, group);
  }
  const countsById = new Map(counts.map(count => [count.entityId, count]));
  const present = new Set(units.filter(u => u.locationId === locationId && u.status === "AVAILABLE").map(u => u.id));
  const changes = new Map<string, Change[]>();
  const unresolved: { date: string; reference: string; type: string; quantity: number }[] = [];
  const uncertain = new Map<string, string>();
  for (const movement of movements) {
    const { productId, type, reference, quantity, createdAt } = movement;
    const candidates = byProduct.get(productId) ?? [];
    const day = lima.format(createdAt);
    const change: Change = { day, in: [], out: [], reference };
    let matched = true;
    if (type === "PHYSICAL_COUNT") {
      const count = countsById.get(reference);
      const before = count && auditUnitIds(count.before);
      const after = count && auditUnitIds(count.after);
      if (before && after) {
        const prior = new Set(before);
        const next = new Set(after);
        change.in = after.filter(id => !prior.has(id));
        change.out = before.filter(id => !next.has(id));
      } else matched = false;
    } else if (transferTypes.includes(type)) {
      const ids = candidates.filter(u => u.transfers.some(t => {
        const doc = t.detail.transfer;
        return doc.number === reference && (type === "TRANSFER_IN" ? doc.destinationId : doc.originId) === locationId;
      })).map(u => u.id);
      if (type === "TRANSFER_OUT") change.out = ids;
      else change.in = ids;
    } else if (type === externalSaleOut) {
      const stockOut = stockOuts.get(reference);
      if (stockOut?.unitId && candidates.some(unit => unit.id === stockOut.unitId)) {
        change.out = [stockOut.unitId];
        if (stockOut.externalReference) {
          change.reference += " · Comprobante " + stockOut.externalReference;
        }
      } else matched = false;
    } else if (type === "PURCHASE" || type === "SUPPLIER_RETURN") {
      const archived = new Set(movement.legacyUnitIds);
      const ids = candidates.filter(unit => archived.has(unit.id)).map(unit => unit.id);
      if (type === "PURCHASE") change.in = ids;
      else change.out = ids;
    } else if (type === "INITIAL_RECEIPT" || type === "OPENING") {
      const received = candidates.filter(u => present.has(u.id) && !u.fromLegacyPurchase);
      const exact = received.filter(u => +u.createdAt === +createdAt);
      // Older registrations inserted the unit before writing the movement, so
      // the timestamps can differ. Only use the fallback if the batch matches
      // the movement's quantity without choosing among candidate units.
      const batch = exact.length === quantity ? exact : received.filter(u => {
        const delay = +createdAt - +u.createdAt;
        return delay >= 0 && delay <= 60_000;
      });
      change.in = batch.map(u => u.id);
    } else matched = false;

    if (!matched || change.in.length - change.out.length !== quantity) {
      if (!uncertain.has(productId)) uncertain.set(productId, day);
      unresolved.push({ date: day, reference, type, quantity });
      continue;
    }
    change.in.forEach(id => present.delete(id));
    change.out.forEach(id => present.add(id));
    if (day > period.last) continue;
    for (const id of [...change.in, ...change.out]) {
      const list = changes.get(id) ?? [];
      list.push(change);
      changes.set(id, list);
    }
  }

  // The reverse scan leaves the set at the opening instant. Advance through the
  // selected month to get its closing state before laying out the day columns.
  const rows = units.flatMap(unit => {
    const events = changes.get(unit.id) ?? [];
    const opening = present.has(unit.id);
    const uncertainThrough = uncertain.get(unit.productId);
    const receivedByClosing = lima.format(unit.createdAt) <= period.last;
    if (!receivedByClosing || (!opening && !events.length && !(uncertainThrough && unit.locationId === locationId))) return [];
    const closing = events.length ? events[0].in.includes(unit.id) : opening;
    const rowData = rewindUnit(closing, events, unit.id, period, uncertainThrough);
    const memory = [unit.product.ram && unit.product.ram + " RAM", unit.product.storage].filter(Boolean).join(" + ");
    return [{ unit, ...rowData, description: [unit.product.name, memory].filter(Boolean).join(" · ") }];
  });
  return { location, rows, unresolved };
}

type MonthlyKardex = Awaited<ReturnType<typeof getMonthlyKardex>>;

export function addMonthlyKardex(book: ExcelJS.Workbook, period: Period, data: MonthlyKardex, name = "Kardex mensual") {
  const { location, rows, unresolved } = data;
  const sheet = book.addWorksheet(name);
  const widths = [15, 47, 20, 19, 19, 9, 34, 12];
  const fixed = widths.length;
  const end = fixed + period.days * 3;
  sheet.columns = [...widths, ...Array<number>(period.days * 3).fill(9)].map(width => ({ width }));
  const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
  const thin: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FFCFD9E5" } },
    bottom: { style: "thin", color: { argb: "FFCFD9E5" } },
    left: { style: "thin", color: { argb: "FFCFD9E5" } },
    right: { style: "thin", color: { argb: "FFCFD9E5" } },
  };
  sheet.mergeCells(1, 1, 1, fixed - 1);
  sheet.mergeCells(2, 1, 2, fixed - 1);
  sheet.mergeCells(1, fixed, 2, fixed);
  sheet.getCell("A1").value = "KARDEX " + location.name.toUpperCase();
  sheet.getCell("A2").value = "Documento de Control Interno de Movimiento de Inventario · " + period.month;
  for (const row of [1, 2]) {
    const cell = sheet.getCell(row, 1);
    cell.fill = fill("FF204672");
    cell.font = { color: { argb: "FFFFFFFF" }, bold: row === 1, italic: row === 2, size: row === 1 ? 16 : 10 };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(row).height = 26;
  }
  const openingDate = new Date(period.start.getTime() - 86400000);
  sheet.getCell(1, fixed).value = "STOCK\nINICIAL\n" + lima.format(openingDate).split("-").reverse().join("/");
  sheet.getCell(1, fixed).fill = fill("FFFFF3D6");
  sheet.getCell(1, fixed).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  sheet.getRow(4).values = ["Fecha de ingreso", "Descripción del producto / Modelo", "Color", "IMEI 1", "IMEI 2", "Cant.", "Observaciones", "Stock inicial"];
  for (let col = 1; col <= fixed; col++) {
    const cell = sheet.getCell(4, col);
    cell.fill = fill("FF204672");
    cell.font = { color: { argb: "FFFFFFFF" }, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }
  for (let day = 1; day <= period.days; day++) {
    const col = fixed + (day - 1) * 3 + 1;
    sheet.mergeCells(1, col, 1, col + 2);
    const date = sheet.getCell(1, col);
    date.value = new Date(period.month + "-" + String(day).padStart(2, "0") + "T00:00:00Z");
    date.numFmt = "dd/mm/yyyy";
    date.alignment = { horizontal: "center", vertical: "middle" };
    date.font = { bold: true };
    for (const [index, label] of ["ENTRADA", "SALIDA", "SALDO"].entries()) {
      const cell = sheet.getCell(4, col + index);
      cell.value = label;
      cell.fill = fill("FFFFF3D6");
      cell.border = thin;
      cell.alignment = { horizontal: "center" };
    }
  }
  for (const rowData of rows) {
    const { unit, description } = rowData;
    const row = sheet.addRow([
      lima.format(unit.createdAt), description,
      unit.product.color, unit.imei, unit.imei2 ?? "", 1, unit.product.description,
      rowData.opening ?? "—",
      ...rowData.columns.flatMap(day => [day.entry || null, day.exit || null, day.balance ?? "—"]),
    ]);
    for (const [index, day] of rowData.columns.entries()) {
      const note = [...new Set(day.references)].reverse().join("\n");
      if (note) {
        if (day.entry) row.getCell(fixed + index * 3 + 1).note = note;
        if (day.exit) row.getCell(fixed + index * 3 + 2).note = note;
      }
    }
    for (let col = 1; col <= end; col++) {
      const cell = row.getCell(col);
      cell.fill = fill(row.number % 2 ? "FFEAF1FA" : "FFFFFFFF");
      if (col === fixed && rowData.opening === 1) cell.fill = fill("FFA5EDF5");
      if (col > fixed && cell.value && (col - fixed) % 3 === 1) cell.fill = fill("FFD9F1DC");
      if (col > fixed && cell.value && (col - fixed) % 3 === 2) cell.fill = fill("FFFFDDB2");
      if (col >= fixed) cell.border = thin;
    }
  }
  sheet.views = [{ state: "frozen", xSplit: fixed - 1, ySplit: 4 }];
  sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(4, sheet.rowCount), column: fixed } };
  if (unresolved.length) {
    let notes = book.getWorksheet("Por conciliar");
    if (!notes) {
      notes = book.addWorksheet("Por conciliar");
      notes.columns = [24, 18, 28, 24, 15].map(width => ({ width }));
      notes.addRow(["Ubicación", "Fecha", "Referencia", "Movimiento", "Cantidad"]);
      notes.getRow(1).font = { bold: true };
    }
    notes.addRows(unresolved.map(r => [location.name, r.date, r.reference, movementLabel(r.type), r.quantity]));
  }
}
