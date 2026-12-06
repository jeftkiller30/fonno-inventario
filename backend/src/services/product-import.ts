import ExcelJS from "exceljs";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { transaction } from "../config/db.js";
import type { Actor } from "../types/auth.js";
import { AppError, check } from "../utils/errors.js";
import { locationAccess } from "./access.js";
import { createProduct } from "./catalog.js";

export const xlsxMimeType =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const maxRows = 500;
const maxColumns = 60;

const columns = {
  code: "Código",
  name: "Producto",
  type: "Tipo",
  brandId: "Marca",
  categoryId: "Categoría",
  model: "Modelo",
  color: "Color",
  ram: "RAM",
  storage: "Almacenamiento",
  initialImei: "IMEI 1",
  initialImei2: "IMEI 2",
  initialLocationId: "Lugar de ingreso inicial",
  initialQuantity: "Stock inicial",
  minStock: "Stock mínimo",
  description: "Descripción",
};
type Column = keyof typeof columns;
type ProductRow = Record<Column, string> & { number: number };

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "")
    .trim().toLowerCase().replace(/\s+/g, " ");
}

const headers = new Map(
  Object.entries(columns).map(([key, label]) => [normalize(label), key as Column]),
);
headers.set("nombre del producto", "name");
headers.set("nombre", "name");
headers.set("imei", "initialImei");
headers.set("ubicacion", "initialLocationId");

export async function productImportTemplate() {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Productos", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = Object.entries(columns).map(([key, header]) => ({
    header,
    width: Math.max(header.length + 4, key === "name" || key === "description" ? 35 : 17),
    style: { numFmt: ["code", "initialImei", "initialImei2"].includes(key) ? "@" : "General" },
  }));
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF14283F" },
  };

  const guide = book.addWorksheet("Indicaciones");
  guide.getColumn(1).width = 105;
  guide.addRows([
    ["Cómo llenar la plantilla"],
    ["Usa una fila por producto nuevo. Escribe Celular o Accesorio en Tipo."],
    ["Usa los nombres de marca, categoría y ubicación que aparecen en el sistema."],
    ["JBL está disponible únicamente para accesorios."],
    ["Para celulares indica modelo, color, almacenamiento, IMEI 1 y lugar de ingreso. El IMEI 2 es opcional."],
    ["Producto y Categoría se pueden dejar vacíos para celulares si deseas que se completen automáticamente."],
    ["Si un accesorio tiene stock inicial, indica la tienda o bodega de ingreso."],
    ["Escribe Código e IMEI como texto para conservar los ceros iniciales."],
    ["Si dejas Stock mínimo vacío, se aplicará el mínimo configurado en el sistema."],
  ]);
  guide.getCell("A1").font = { bold: true };
  return Buffer.from(await book.xlsx.writeBuffer());
}

export async function readProductImportRows(file: Buffer): Promise<ProductRow[]> {
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(Uint8Array.from(file).buffer);
  } catch {
    throw new AppError(422, "No se pudo leer el archivo. Usa un Excel .xlsx válido.");
  }
  const sheet = book.getWorksheet("Productos") ?? book.worksheets[0];
  check(sheet, "El archivo no tiene una hoja de productos.", 422);
  check(sheet.actualColumnCount <= maxColumns, "El Excel tiene demasiadas columnas. Usa la plantilla de Productos.", 422);
  check(sheet.rowCount <= maxRows + 1, `Importa hasta ${maxRows} filas por archivo.`, 422);

  const indexes = new Map<Column, number>();
  sheet.getRow(1).eachCell((cell, index) => {
    const key = typeof cell.value === "string" ? headers.get(normalize(cell.value)) : undefined;
    if (!key) return;
    check(!indexes.has(key), `La columna «${columns[key]}» está repetida.`, 422);
    indexes.set(key, index);
  });
  for (const key of ["code", "type", "brandId"] as const) {
    check(indexes.has(key), `Falta la columna «${columns[key]}» en la primera fila.`, 422);
  }

  const rows: ProductRow[] = [];
  const codes = new Set<string>();
  const imeis = new Set<string>();
  sheet.eachRow((row, number) => {
    if (number === 1) return;
    const data = Object.fromEntries(Object.keys(columns).map(key => [key, ""])) as Record<Column, string>;
    for (const [key, index] of indexes) {
      const value = row.getCell(index).value;
      if (value == null) continue;
      check(
        typeof value === "string" || typeof value === "number",
        `Fila ${number}: escribe un valor de texto o número en «${columns[key]}», sin fórmulas.`,
        422,
      );
      data[key] = String(value).trim();
    }
    if (Object.values(data).every(value => !value)) return;

    check(data.code, `Fila ${number}: indica el código del producto.`, 422);
    check(!codes.has(data.code), `Fila ${number}: el código «${data.code}» está repetido en el Excel.`, 422);
    codes.add(data.code);
    for (const imei of [data.initialImei, data.initialImei2]) {
      if (!imei) continue;
      check(/^\d{15}$/.test(imei), `Fila ${number}: cada IMEI debe tener 15 dígitos.`, 422);
      check(!imeis.has(imei), `Fila ${number}: el IMEI ${imei} está repetido en el Excel.`, 422);
      imeis.add(imei);
    }
    rows.push({ ...data, number });
  });
  check(rows.length > 0, "El Excel no contiene productos para importar.", 422);
  return rows;
}

function lookup(records: { id: string; name: string }[], value: string, label: string) {
  check(value, `Indica ${label}.`, 422);
  const matches = records.filter(record => normalize(record.name) === normalize(value));
  check(matches.length === 1, `No se encontró ${label} activa y única para «${value}».`, 422);
  return matches[0];
}

function ramValue(value: string) {
  const match = /^(\d+(?:[.,]\d+)?)\s*(?:GB)?$/i.exec(value);
  return match ? `${match[1].replace(",", ".")} GB` : value;
}

function rowError(error: unknown, number: number): never {
  if (error instanceof AppError) {
    throw new AppError(error.status, `Fila ${number}: ${error.message}`);
  }
  if (error instanceof ZodError) {
    const field = error.issues[0]?.path[0] as Column;
    throw new AppError(422, `Fila ${number}: revisa el valor de «${columns[field] ?? "Producto"}».`);
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new AppError(409, `Fila ${number}: el código o uno de los IMEI ya está registrado.`);
  }
  throw error;
}

export async function importProducts(actor: Actor, file: Buffer) {
  const rows = await readProductImportRows(file);
  return transaction(async tx => {
    const [brands, categories, locations, company] = await Promise.all([
      tx.brand.findMany({ where: { active: true }, select: { id: true, name: true } }),
      tx.category.findMany({ where: { active: true }, select: { id: true, name: true } }),
      tx.location.findMany({
        where: { active: true, kind: { in: ["WAREHOUSE", "STORE"] } },
        select: { id: true, name: true },
      }),
      tx.setting.findUnique({ where: { id: "company" }, select: { minStock: true } }),
    ]);

    for (const row of rows) {
      try {
        const type = normalize(row.type);
        const serialized = type === "celular";
        check(serialized || type === "accesorio", "En Tipo escribe Celular o Accesorio.", 422);
        const brand = lookup(brands, row.brandId, "la marca");
        const category = lookup(categories, row.categoryId || (serialized ? "Celulares" : ""), "la categoría");
        if (serialized) {
          check(normalize(category.name) === "celulares", "Los celulares deben usar la categoría Celulares.", 422);
        }
        const locationName = row.initialLocationId.replace(/\s*·\s*(tienda|bodega)$/i, "");
        const location = locationName ? lookup(locations, locationName, "la ubicación") : undefined;
        if (location) locationAccess(actor, location.id);
        check(!row.initialQuantity || /^\d+$/.test(row.initialQuantity), "Stock inicial debe ser un número entero.", 422);
        let quantity = Number(row.initialQuantity);
        if (serialized) {
          check(!row.initialQuantity || quantity === 1, "Cada fila de celular registra un equipo. Deja Stock inicial vacío o escribe 1.", 422);
          quantity = 0;
        }
        check(!row.minStock || /^\d+$/.test(row.minStock), "Stock mínimo debe ser un número entero.", 422);
        const modelHasBrand = normalize(row.model).startsWith(normalize(brand.name) + " ");
        const name = row.name || (serialized ? (modelHasBrand ? row.model : `${brand.name} ${row.model}`) : "");

        await createProduct(tx, actor, {
          code: row.code,
          name,
          model: row.model,
          color: row.color,
          ram: ramValue(row.ram),
          storage: row.storage,
          brandId: brand.id,
          categoryId: category.id,
          serialized,
          initialImei: row.initialImei || undefined,
          initialImei2: row.initialImei2 || undefined,
          initialLocationId: location?.id,
          initialQuantity: quantity,
          minStock: row.minStock || (company?.minStock ?? 5),
          description: row.description,
        });
      } catch (error) {
        rowError(error, row.number);
      }
    }

    const imported = rows.length;
    return {
      imported,
      message: imported === 1 ? "Se importó 1 producto." : `Se importaron ${imported} productos.`,
    };
  });
}
