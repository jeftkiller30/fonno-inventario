import type { Tx } from "../config/db.js";

export const externalSaleOut = "EXTERNAL_SALE_OUT";
export const stockOutAuditModule = "stock-outs";

type StockOutDetails = ({ unitId: string; imei: string } | { unitId: null; imei: null }) & {
  imei2: string | null;
  externalReference: string | null;
};

export async function readStockOutDetails(
  client: Pick<Tx, "auditLog">,
  references: readonly string[],
) {
  const details = new Map<string, StockOutDetails>();
  if (!references.length) return details;

  // The movement reference links to the immutable audit snapshot from the same transaction.
  const rows = await client.auditLog.findMany({
    where: { module: stockOutAuditModule, action: "CREATE", entityId: { in: [...new Set(references)] } },
    select: { entityId: true, after: true },
  });
  for (const { entityId, after } of rows) {
    if (!after || typeof after !== "object" || Array.isArray(after)) continue;
    const { unitId, imei, imei2, externalReference } = after;
    const receipt = typeof externalReference === "string" ? externalReference : null;
    if (typeof unitId === "string" && typeof imei === "string") {
      details.set(entityId, { unitId, imei, imei2: typeof imei2 === "string" ? imei2 : null, externalReference: receipt });
    } else if (unitId === null && imei === null) {
      details.set(entityId, { unitId, imei, imei2: null, externalReference: receipt });
    }
  }
  return details;
}
