import { z } from "zod";
import { transaction, type Tx } from "../config/db.js";
import type { Actor } from "../types/auth.js";
import { transferSchema } from "../validators/schemas.js";
import { check } from "../utils/errors.js";
import { allow, locationAccess, managesAllTransfers } from "./access.js";
import { audit } from "./audit.js";
import { move, changeUnits, validateLines } from "./stock.js";
import { number } from "./numbers.js";

async function checkTransferRoute(tx: Tx, originId: string, destinationId: string) {
  check(originId !== destinationId, "Origen y destino deben ser diferentes.");
  const locations = await tx.location.findMany({
    where: { id: { in: [originId, destinationId] }, active: true, kind: { in: ["STORE", "WAREHOUSE"] } },
    select: { kind: true },
  });
  check(locations.length === 2, "Ubicaciones inválidas.");
  if (locations.every(location => location.kind === "STORE")) {
    const settings = await tx.setting.findUnique({ where: { id: "company" } });
    check(settings?.allowStoreTransfers, "Las transferencias entre tiendas requieren habilitación del administrador.", 403);
  }
}

export function createTransfer(actor: Actor, input: z.infer<typeof transferSchema>) {
  return transaction(async tx => {
    if (!managesAllTransfers(actor)) locationAccess(actor, input.originId);
    await checkTransferRoute(tx, input.originId, input.destinationId);
    await validateLines(tx, input.lines, input.originId);
    // The draft does not reserve stock. Revalidate before sending.
    const transfer = await tx.transfer.create({
      data: {
        number: await number(tx, "TR"), originId: input.originId, destinationId: input.destinationId,
        userId: actor.id, notes: input.notes,
        details: { create: input.lines.map(line => ({
          productId: line.productId, quantity: line.quantity,
          units: { create: line.unitIds.map(unitId => ({ unitId })) },
        })) },
      },
    });
    await audit(tx, actor.id, "CREATE", "transfers", transfer.id, undefined, transfer);
    await tx.notification.create({ data: {
      locationId: transfer.destinationId, title: `Transferencia ${transfer.number} pendiente`,
      type: "TRANSFER", reference: transfer.id,
    } });
    return transfer;
  });
}

const requestSchema = transferSchema.extend({
  lines: transferSchema.shape.lines.element.omit({ unitIds: true }).strict().array().min(1).max(100),
}).strict();

export function requestTransfer(actor: Actor, body: unknown) {
  check(["GENERAL", "MANAGER", "SELLER"].includes(actor.role), "Solo una tienda puede solicitar un traslado.", 403);
  const input = requestSchema.parse(body);
  locationAccess(actor, input.destinationId);
  return transaction(async tx => {
    await checkTransferRoute(tx, input.originId, input.destinationId);
    const destination = await tx.location.findUniqueOrThrow({ where: { id: input.destinationId } });
    check(destination.kind === "STORE", "El destino de la solicitud debe ser una tienda.");
    const productIds = new Set(input.lines.map(line => line.productId));
    check(productIds.size === input.lines.length, "Agrupa cada producto en una sola línea.");
    const products = await tx.product.findMany({
      where: { id: { in: [...productIds] }, active: true },
      select: { id: true, serialized: true },
    });
    const productById = new Map(products.map(product => [product.id, product]));
    for (const line of input.lines) {
      const product = productById.get(line.productId);
      check(product, "Selecciona productos activos.");
      check(!product.serialized || line.quantity <= 1000, "Puedes solicitar hasta 1000 equipos por producto.");
    }
    const request = await tx.transfer.create({
      data: {
        number: await number(tx, "TR"),
        originId: input.originId,
        destinationId: input.destinationId,
        userId: actor.id,
        status: "REQUESTED",
        notes: input.notes,
        details: { create: input.lines },
      },
    });
    await audit(tx, actor.id, "REQUEST_TRANSFER", "transfers", request.id, undefined, {
      ...request, details: input.lines,
    });
    await tx.notification.create({ data: {
      locationId: input.originId,
      title: `Solicitud de traslado ${request.number} para ${destination.name}`,
      type: "TRANSFER",
      reference: request.id,
    } });
    return request;
  });
}

const resolutionInput = z.object({ resolution: z.string().trim().min(5).max(1000) });
const requestedShipment = z.object({ lines: transferSchema.shape.lines }).strict();

export function transferAction(actor: Actor, id: string, action: string, body: unknown = {}) {
  const send = action === "send", receive = action === "receive", reject = action === "reject";
  const declineRequest = action === "decline-request";
  const destinationAction = receive || reject || action === "discrepancy";
  check(destinationAction || send || declineRequest || action === "cancel" || action === "resolve-difference", "Acción no válida.");
  allow(actor, destinationAction ? "transfers:receive" : "transfers:write");

  return transaction(async tx => {
    const transfer = await tx.transfer.findUnique({
      where: { id }, include: { details: { include: { units: true } } },
    });
    check(transfer, "Transferencia no encontrada.", 404);
    if (!managesAllTransfers(actor))
      locationAccess(actor, destinationAction ? transfer.destinationId : transfer.originId);

    if (declineRequest) {
      check(transfer.status === "REQUESTED", "La solicitud ya fue atendida.", 409);
      const result = await tx.transfer.update({ where: { id }, data: { status: "REJECTED" } });
      await audit(tx, actor.id, "DECLINE_TRANSFER_REQUEST", "transfers", id, transfer, result);
      await tx.notification.create({ data: {
        locationId: transfer.destinationId,
        title: `Solicitud de traslado ${transfer.number} rechazada`,
        type: "TRANSFER",
        reference: id,
      } });
      return result;
    }

    if (action === "discrepancy") {
      check(transfer.status === "SENT", "Solo puede reportar diferencias antes de recibir.", 409);
      const { resolution } = resolutionInput.parse(body);
      const result = await tx.transfer.update({
        where: { id }, data: { discrepancy: resolution, discrepancyResolved: false },
      });
      await audit(tx, actor.id, "DISCREPANCY", "transfers", id, transfer, result);
      await tx.notification.create({ data: {
        locationId: transfer.originId, title: `Diferencia reportada en ${transfer.number}`,
        type: "TRANSFER_DIFFERENCE", reference: id,
      } });
      return result;
    }

    if (action === "resolve-difference") {
      check(transfer.status === "SENT" && !transfer.discrepancyResolved, "No hay diferencia pendiente.", 409);
      const { resolution } = resolutionInput.parse(body);
      const result = await tx.transfer.update({
        where: { id }, data: {
          discrepancyResolved: true, discrepancy: `${transfer.discrepancy}\nResolución: ${resolution}`,
        },
      });
      await audit(tx, actor.id, "RESOLVE_DIFFERENCE", "transfers", id, transfer, result);
      return result;
    }

    const allowedStatus = send ? ["PENDING", "REQUESTED"] : destinationAction ? ["SENT"] : ["PENDING", "SENT"];
    check(allowedStatus.includes(transfer.status), "Transferencia ya procesada.", 409);
    if (receive) {
      check(transfer.discrepancyResolved, "El origen debe resolver la diferencia reportada antes de confirmar.", 409);
    }
    let lines = transfer.details.map(detail => ({
      productId: detail.productId, quantity: detail.quantity, unitIds: detail.units.map(unit => unit.unitId),
    }));
    if (send) {
      await checkTransferRoute(tx, transfer.originId, transfer.destinationId);
      if (transfer.status === "REQUESTED") {
        lines = requestedShipment.parse(body).lines;
        const quantities = new Map(transfer.details.map(detail => [detail.productId, detail.quantity]));
        check(
          lines.length === quantities.size && lines.every(line => quantities.get(line.productId) === line.quantity),
          "El envío debe corresponder a los productos y cantidades de la solicitud.",
        );
      }
      await validateLines(tx, lines, transfer.originId);
      if (transfer.status === "REQUESTED") {
        const detailByProduct = new Map(transfer.details.map(detail => [detail.productId, detail.id]));
        const units = lines.flatMap(line => line.unitIds.map(unitId => ({
          detailId: detailByProduct.get(line.productId)!,
          unitId,
        })));
        if (units.length) await tx.transferUnit.createMany({ data: units });
      }
    }

    for (const { productId, quantity, unitIds: units } of lines) {
      if (send) {
        await changeUnits(tx, units, productId, transfer.originId, "AVAILABLE", "TRANSFERRED");
        await move(tx, actor, productId, transfer.originId, -quantity, 0, "TRANSFER_OUT", transfer.number);
      } else if (receive) {
        await changeUnits(tx, units, productId, transfer.originId, "TRANSFERRED", "AVAILABLE", transfer.destinationId);
        await move(tx, actor, productId, transfer.destinationId, quantity, 0, "TRANSFER_IN", transfer.number);
      } else if (transfer.status === "SENT") {
        await changeUnits(tx, units, productId, transfer.originId, "TRANSFERRED", "AVAILABLE");
        await move(tx, actor, productId, transfer.originId, quantity, 0, "TRANSFER_REVERT", transfer.number);
      }
    }

    const status = send ? "SENT" : receive ? "RECEIVED" : reject ? "REJECTED" : "CANCELLED";
    const result = await tx.transfer.update({ where: { id }, data: { status } });
    await audit(tx, actor.id, action, "transfers", id, transfer, result);
    await tx.notification.create({ data: {
      locationId: destinationAction ? transfer.originId : transfer.destinationId,
      title: `Transferencia ${transfer.number}: ${status}`, type: "TRANSFER", reference: id,
    } });
    return result;
  });
}

