import { Prisma } from '@prisma/client';
import type { Tx } from '../config/db.js';
const productPriceFields = new Set(['purchasePrice', 'salePrice', 'previousPurchasePrice', 'previousSalePrice']);
export function omitProductPricing(key: string, value: unknown) {
 return productPriceFields.has(key) ? undefined : value;
}
export async function audit(tx: Tx, userId: string | null, action: string, module: string, entityId: string, before?: unknown, after?: unknown, ip?: string) {
 const json = (v: unknown) => v === undefined ? undefined : JSON.parse(JSON.stringify(v, omitProductPricing)) as Prisma.InputJsonValue;
 return tx.auditLog.create({data:{userId, action, module, entityId, before:json(before), after:json(after), ip}});
}
