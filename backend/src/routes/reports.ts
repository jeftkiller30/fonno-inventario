import { Router } from "express";

import ExcelJS from "exceljs";

import PDFDocument from "pdfkit";

import { authorize } from "../middlewares/auth.js";

import { can } from "../services/access.js";

import { list } from "../services/catalog.js";
import { movementLabel } from "../services/stock.js";
import { externalSaleOut, readStockOutDetails } from "../services/stock-out-history.js";
import { db } from "../config/db.js";

import { check } from "../utils/errors.js";
import {
  addMonthlyKardex, getMonthlyKardex, kardexPeriod, monthlyKardexLocations,
} from "../services/monthly-kardex.js";

export const reports = Router();
reports.use(authorize("reports:read"));

const sources: Record<string, string> = {
  inventory: "inventory",
  "store-stock": "inventory",
  "warehouse-stock": "inventory",
  "low-stock": "inventory",
  suppliers: "suppliers",
  transfers: "transfers",
  movements: "movements",
  "kardex-celulares": "movements",
};

type ReportRow = Record<string, string | number>;

function addSheet(book: ExcelJS.Workbook, name: string, keys: string[], rows: ReportRow[]) {
  const sheet = book.addWorksheet(name);
  sheet.columns = keys.map((k) => ({
    header: k,
    key: k,
    width: k.startsWith("IMEI") ? 32 : 24,
  }));
  rows.forEach((row) => {
    const date = row["Fecha (Perú)"];
    // Excel dates have no time zone. Store the displayed Lima time as a date cell.
    sheet.addRow(typeof date === "string"
      ? { ...row, "Fecha (Perú)": new Date(date.replace(" ", "T") + "Z") }
      : row);
  });
  if (keys.includes("Fecha (Perú)")) sheet.getColumn("Fecha (Perú)").numFmt = "dd/mm/yyyy hh:mm:ss";
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF14283F" },
  };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: keys.length } };
  return sheet;
}

const kardexKeys = [
  "Fecha (Perú)", "Código", "Celular", "Ubicación", "Movimiento",
  "Referencia", "Comprobante externo", "IMEI 1", "IMEI 2", "Saldo anterior", "Entrada", "Salida", "Saldo", "Usuario",
];
const stockKeys = ["Código", "Celular", "Ubicación", "Disponible", "Reservado"];

async function kardexRows(records: any[]): Promise<ReportRow[]> {
  const transferTypes = new Set(["TRANSFER_IN", "TRANSFER_OUT", "TRANSFER_REVERT"]);
  const references = [...new Set(records.filter((r) => transferTypes.has(r.type)).map((r) => r.reference as string))];
  const transfers = references.length ? await db.transfer.findMany({
    where: { number: { in: references } },
    select: {
      number: true,
      originId: true,
      destinationId: true,
      details: { select: { productId: true, units: { select: { unit: { select: { imei: true, imei2: true } } } } } },
    },
  }) : [];
  const byReference = new Map(transfers.map((t) => [t.number, t]));
  const stockOuts = await readStockOutDetails(db, records.filter(r => r.type === externalSaleOut).map(r => r.reference));
  const date = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Lima", dateStyle: "short", timeStyle: "medium",
  });
  return records.map((r) => {
    const stockOut = r.type === externalSaleOut ? stockOuts.get(r.reference) : undefined;
    const transfer = transferTypes.has(r.type) ? byReference.get(r.reference) : undefined;
    const expectedLocation = r.type === "TRANSFER_IN" ? transfer?.destinationId : transfer?.originId;
    const units = transfer && expectedLocation === r.locationId
      ? transfer.details.filter((d) => d.productId === r.productId).flatMap((d) => d.units)
      : [];
    return {
      "Fecha (Perú)": date.format(r.createdAt),
      Código: r.product.code,
      Celular: r.product.name,
      Ubicación: r.location.name,
      Movimiento: movementLabel(r.type),
      Referencia: r.reference,
      "Comprobante externo": stockOut?.externalReference ?? "",
      "IMEI 1": stockOut?.imei ?? units.map(({ unit }) => unit.imei).join(", "),
      "IMEI 2": stockOut ? stockOut.imei2 ?? "" : units.some(({ unit }) => unit.imei2) ? units.map(({ unit }) => unit.imei2 ?? "—").join(", ") : "",
      "Saldo anterior": r.balance - r.quantity,
      Entrada: Math.max(r.quantity, 0),
      Salida: Math.max(-r.quantity, 0),
      Saldo: r.balance,
      Usuario: r.user?.name ?? "",
    };
  });
}

reports.get("/:type", async (req, res) => {
  const type = String(req.params.type);
  check(Object.hasOwn(sources, type), "Reporte no encontrado.", 404);
  const source = sources[type];
  check(
    can(req.actor, (source === "movements" ? "inventory" : source) + ":read"),
    "No tiene acceso a los datos de este reporte.",
    403,
  );
  if (type === "warehouse-stock" || type === "store-stock") {
    const permission = type === "warehouse-stock" ? "warehouses:read" : "stores:read";
    check(can(req.actor, permission), "No tiene acceso a los datos de este reporte.", 403);
  }

  const kardex = type === "kardex-celulares";
  const period = kardex && req.query.month !== undefined ? kardexPeriod(req.query.month) : undefined;
  const locationId = req.query.locationId;
  if (period) check(locationId === undefined || typeof locationId === "string", "Ubicación inválida.");
  const { productId, categoryId, brandId } = req.query;
  const monthly = [];
  if (period) {
    const ids = await monthlyKardexLocations(req.actor, typeof locationId === "string" ? locationId : undefined);
    check(ids.length, "Tu cuenta no tiene tiendas ni almacenes disponibles para el kardex.");
    for (const id of ids) {
      monthly.push(await getMonthlyKardex(req.actor, id, period, {
        productId: typeof productId === "string" ? productId : undefined,
        categoryId: typeof categoryId === "string" ? categoryId : undefined,
        brandId: typeof brandId === "string" ? brandId : undefined,
      }));
    }
  }
  const monthlyPreview = period && req.query.format !== "xlsx";
  const options = { serializedOnly: kardex };
  const query = {
    ...req.query,
    ...(kardex ? { sort: "createdAt", order: "asc" } : {}),
    ...(period ? { from: period.start.toISOString(), to: period.last, userId: undefined } : {}),
    limit: 1000,
    page: 1,
  };
  const first = monthlyPreview ? { data: [], total: 0 } : await list(req.actor, source, query, options);
  check(
    first.total <= 10000,
    "El reporte supera 10 000 registros. Reduzca el rango de fechas.",
  );
  let records = first.data;

  for (let page = 2; page <= Math.ceil(first.total / 1000); page++)
    records = records.concat(
      (await list(req.actor, source, { ...query, page }, options)).data,
    );

  if (type === "low-stock")
    records = records.filter(
      (r: any) => r.available <= (r.minStock ?? r.product.minStock),
    );

  if (type === "store-stock")
    records = records.filter((r: any) => r.location.kind === "STORE");
  if (type === "warehouse-stock")
    records = records.filter((r: any) => r.location.kind === "WAREHOUSE");

  let rows: any[] = records.map((r: any) => ({
    Documento: r.number || r.id,
    Producto:
      r.product?.name ||
      r.unit?.product?.name ||
      "",
    Ubicación: r.location?.name || r.origin?.name || "",
    Destino: r.destination?.name || "",
    Proveedor: r.supplier?.name || r.name || "",
    Usuario: r.user?.name || "",
    Estado: r.status || "",
    Disponible: r.available ?? "",
    Reservado: r.reserved ?? "",
    Cantidad: type === "transfers"
      ? r.details.reduce((total: number, line: { quantity: number }) => total + line.quantity, 0)
      : r.quantity ?? "",
    Saldo: r.balance ?? "",
    Total: r.total ? Number(r.total) : "",
    Fecha: r.createdAt?.toISOString() || "",
    Tipo: movementLabel(r.type || ""),
    Referencia: r.reference || "",
  }));

  if (type === "inventory") {
    const groups = new Map<string, any>();
    const locations = [
      ...new Set<string>(records.map((r: any) => r.location.name)),
    ];
    for (const r of records) {
      const g = groups.get(r.productId) || {
        Producto: r.product.name,
        ...Object.fromEntries(locations.map((n) => [n, 0])),
        Total: 0,
        Reservado: 0,
      };
      g[r.location.name] += r.available;
      g.Total += r.available;
      g.Reservado += r.reserved;
      groups.set(r.productId, g);
    }
    rows = [...groups.values()];
  }

  if (monthlyPreview) {
    rows = monthly.flatMap(({ location, rows }) => rows.map(row => ({
      Celular: row.description,
      Color: row.unit.product.color,
      "IMEI 1": row.unit.imei,
      "IMEI 2": row.unit.imei2 ?? "",
      Ubicación: location.name,
      "Stock inicial": row.opening ?? "—",
      Entradas: row.columns.reduce((total, day) => total + day.entry, 0),
      Salidas: row.columns.reduce((total, day) => total + day.exit, 0),
      "Saldo al cierre": row.columns.at(-1)?.balance ?? "—",
    })));
  } else if (kardex) rows = await kardexRows(records);
  const usedKeys = kardex && !monthlyPreview ? kardexKeys : rows.length
    ? Object.keys(rows[0]).filter((k) => rows.some((r) => r[k] !== ""))
    : ["Resultado"];
  rows = rows.map((r) => Object.fromEntries(usedKeys.map((k) => [k, r[k]])));

  if (req.query.format === "xlsx") {
    const book = new ExcelJS.Workbook();
    if (period) {
      for (const [index, data] of monthly.entries()) {
        const label = data.location.name.replace(/[:\\/\?*\[\]']/g, " ");
        const name = monthly.length === 1 ? "Kardex mensual" : `${index + 1} ${label}`.slice(0, 31).trim();
        addMonthlyKardex(book, period, data, name);
      }
    }
    addSheet(book, period ? "Historial de movimientos" : kardex ? "Kardex celulares" : "FONNO", usedKeys, rows);
    if (kardex) {
      const stockQuery = {
        locationId: req.actor.role === "GENERAL" ? locationId : req.actor.locationId,
        productId, categoryId, brandId, limit: 1000, page: 1,
      };
      const stock = await list(req.actor, "inventory", stockQuery, options);
      check(stock.total <= 10000, "El stock supera 10 000 registros. Filtre por ubicación o producto.");
      const balances = stock.data;
      for (let page = 2; page <= Math.ceil(stock.total / 1000); page++) {
        const next = await list(req.actor, "inventory", { ...stockQuery, page }, options);
        balances.push(...next.data);
      }
      addSheet(book, "Stock actual", stockKeys, balances.map((r: any) => ({
        Código: r.product.code,
        Celular: r.product.name,
        Ubicación: r.location.name,
        Disponible: r.available,
        Reservado: r.reserved,
      })));
    }
    res.type(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.attachment(`fonno-${type}${period ? "-" + period.month : ""}.xlsx`);
    await book.xlsx.write(res);
    res.end();
    return;
  }

  if (req.query.format === "pdf") {
    res.type("application/pdf");
    res.attachment(`fonno-${type}.pdf`);
    const pdf = new PDFDocument({ margin: 40, size: "A4" });
    pdf.pipe(res);
    pdf.fontSize(18).text("FONNO Importaciones");
    pdf
      .fontSize(12)
      .text(`Reporte: ${type} · ${rows.length} registros`)
      .moveDown();
    for (const row of rows) {
      if (pdf.y > 720) pdf.addPage();
      pdf
        .fontSize(9)
        .text(
          Object.entries(row)
            .map(([k, v]) => `${k}: ${v}`)
            .join("  |  "),
          { width: 510 },
        )
        .moveDown(0.8);
    }
    pdf.end();
    return;
  }

  res.json({ data: rows, total: rows.length });
});
