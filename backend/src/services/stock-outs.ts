import { db, transaction, type Tx } from "../config/db.js";
import type { Actor } from "../types/auth.js";
import { check } from "../utils/errors.js";
import { locationAccess, locationWhere } from "./access.js";
import { audit } from "./audit.js";
import { number } from "./numbers.js";
import { changeUnits, move } from "./stock.js";
import { externalSaleOut, readStockOutDetails, stockOutAuditModule } from "./stock-out-history.js";

const productFields = {
  id: true,
  name: true,
  model: true,
  color: true,
  ram: true,
  storage: true,
} as const;
const unitIdentifiers = { id: true, imei: true, imei2: true } as const;

type UnitLookup = { locationId: string; imei: string };
type UnitStockOut = UnitLookup & { unitId: string };
type AccessoryStockOut = { locationId: string; productId: string; quantity: number };
type StockOutInput = (UnitStockOut | AccessoryStockOut) & { externalReference?: string };
type PageQuery = { page: number; limit: number };
type HistoryQuery = PageQuery & { locationId?: string };
type UnitsQuery = PageQuery & { locationId: string; productId: string };

async function findStockOutLocation(client: Tx, actor: Actor, locationId: string) {
  locationAccess(actor, locationId);
  const location = await client.location.findFirst({
    where: { id: locationId, active: true, kind: { in: ["STORE", "WAREHOUSE"] } },
    select: { id: true, name: true },
  });
  check(location, "Selecciona una tienda o almacén activo.", 404);
  return location;
}

async function findAvailableUnit(client: Tx, actor: Actor, { locationId, imei }: UnitLookup) {
  const location = await findStockOutLocation(client, actor, locationId);
  const units = await client.productUnit.findMany({
    where: { locationId, OR: [{ imei }, { imei2: imei }] },
    select: {
      ...unitIdentifiers,
      status: true,
      product: { select: { ...productFields, active: true, serialized: true } },
    },
    take: 2,
  });
  check(units.length, "No se encontró ese IMEI en la ubicación seleccionada.", 404);
  check(units.length === 1, "El IMEI corresponde a más de un equipo en esta ubicación.", 409);
  const unit = units[0];
  check(unit.product.active && unit.product.serialized, "El IMEI no pertenece a un celular activo.", 409);
  check(unit.status !== "SOLD", "Este celular ya salió del inventario.", 409);
  check(unit.status === "AVAILABLE", "El celular ya no está disponible para registrar una salida.", 409);
  const stock = await client.inventory.findUnique({
    where: { productId_locationId: { productId: unit.product.id, locationId } },
    select: { available: true },
  });
  check(stock && stock.available >= 1, "No hay stock disponible para este celular en la ubicación seleccionada.", 409);
  const { id, name, model, color, ram, storage } = unit.product;
  return {
    id: unit.id,
    imei: unit.imei,
    imei2: unit.imei2,
    product: { id, name, model, color, ram, storage },
    location,
  };
}

export function lookupStockOutUnit(actor: Actor, lookup: UnitLookup) {
  return findAvailableUnit(db, actor, lookup);
}

export async function listStockOutUnits(actor: Actor, { locationId, productId, page, limit }: UnitsQuery) {
  return transaction(async (tx) => {
    await findStockOutLocation(tx, actor, locationId);
    const product = await tx.product.findFirst({
      where: { id: productId, active: true, serialized: true },
      select: { id: true },
    });
    check(product, "Selecciona un modelo de celular activo.", 404);
    const where = { locationId, productId, status: "AVAILABLE" as const };
    const [data, total] = await Promise.all([
      tx.productUnit.findMany({
        where,
        select: unitIdentifiers,
        orderBy: [{ imei: "asc" }, { id: "asc" }],
        take: limit,
        skip: (page - 1) * limit,
      }),
      tx.productUnit.count({ where }),
    ]);
    return { data, page, total, limit };
  });
}

async function prepareUnitStockOut(tx: Tx, actor: Actor, input: UnitStockOut) {
  const unit = await findAvailableUnit(tx, actor, input);
  check(unit.id === input.unitId, "El equipo cambió. Vuelve a consultar el IMEI.", 409);
  await changeUnits(tx, [unit.id], unit.product.id, input.locationId, "AVAILABLE", "SOLD");
  return { productId: unit.product.id, quantity: 1, unitId: unit.id, imei: unit.imei, imei2: unit.imei2 };
}

async function prepareAccessoryStockOut(tx: Tx, actor: Actor, { locationId, productId, quantity }: AccessoryStockOut) {
  check(Number.isInteger(quantity) && quantity >= 1 && quantity <= 10000, "Ingresa una cantidad entera entre 1 y 10 000.");
  await findStockOutLocation(tx, actor, locationId);
  const product = await tx.product.findUnique({
    where: { id: productId },
    select: { serialized: true, active: true },
  });
  check(product?.active, "Selecciona un producto activo.", 404);
  check(!product.serialized, "Registra la salida del celular por IMEI.", 409);
  const stock = await tx.inventory.findUnique({
    where: { productId_locationId: { productId, locationId } },
    select: { available: true },
  });
  check(stock && stock.available >= quantity, "La cantidad supera el stock disponible en la ubicación seleccionada.", 409);
  return { productId, quantity, unitId: null, imei: null, imei2: null };
}

export async function createStockOut(actor: Actor, input: StockOutInput) {
  return transaction(async (tx) => {
    const item = "productId" in input
      ? await prepareAccessoryStockOut(tx, actor, input)
      : await prepareUnitStockOut(tx, actor, input);
    const reference = await number(tx, "SS");
    const stock = await move(tx, actor, item.productId, input.locationId, -item.quantity, 0, externalSaleOut, reference);
    await audit(tx, actor.id, "CREATE", stockOutAuditModule, reference, undefined, {
      ...item,
      externalReference: input.externalReference || null,
      locationId: input.locationId,
      reason: "Venta externa",
    });
    return { number: reference, balance: stock.available };
  });
}

export async function listStockOuts(actor: Actor, { locationId, page, limit }: HistoryQuery) {
  if (locationId) locationAccess(actor, locationId);
  const where = { ...locationWhere(actor), ...(locationId ? { locationId } : {}), type: externalSaleOut };
  const [movements, total] = await Promise.all([
    db.inventoryMovement.findMany({
      where,
      include: {
        location: { select: { id: true, name: true } },
        product: { select: productFields },
        user: { select: { name: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      skip: (page - 1) * limit,
    }),
    db.inventoryMovement.count({ where }),
  ]);
  const details = await readStockOutDetails(db, movements.map((movement) => movement.reference));
  const data = movements.map(({ id, reference, createdAt, location, product, user, balance, quantity }) => {
    const detail = details.get(reference);
    return {
      id,
      number: reference,
      createdAt,
      location,
      product,
      user,
      quantity: -quantity,
      imei: detail?.imei ?? null,
      imei2: detail?.imei2 ?? null,
      externalReference: detail?.externalReference ?? null,
      balance,
    };
  });
  return { data, total, page, limit };
}
