import { db } from "../config/db.js";
import type { Actor } from "../types/auth.js";
import { can, inventoryLocationWhere, locationWhere, scoped } from "./access.js";
import { retiredModules } from "./inventory-scope.js";
import { movementLabel } from "./stock.js";

export async function dashboard(a: Actor) {
  const scope = locationWhere(a);
  const [products, stores, stock, recent, notices, movements] = await Promise.all([
    db.product.count({ where: { active: true } }),
    db.store.count({ where: { location: { active: true } } }),
    db.inventory.findMany({ where: {
      AND: [inventoryLocationWhere(a), { location: { active: true }, product: { active: true } }],
    }, include: { product: { include: { category: true } }, location: true } }),
    can(a, "audit:read") ? db.auditLog.findMany({
      where: { module: { notIn: retiredModules } },
      orderBy: { createdAt: "desc" }, take: 5,
      select: { id: true, action: true, module: true, createdAt: true, user: { select: { name: true } } },
    }) : null,
    can(a, "notifications:read") ? db.notification.findMany({
      where: { type: { not: "PURCHASE" }, ...(scoped(a) ? { OR: [scope, { locationId: null }] } : {}) },
      orderBy: { createdAt: "desc" }, take: 8,
    }) : [],
    db.inventoryMovement.findMany({
      where: scope, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 5,
      include: { product: true, location: true, user: { select: { name: true } } },
    }),
  ]);
  const byLocation = new Map<string, number>();
  const byCategory = new Map<string, number>();
  for (const row of stock) {
    byLocation.set(row.location.name, (byLocation.get(row.location.name) || 0) + row.available);
    byCategory.set(row.product.category.name, (byCategory.get(row.product.category.name) || 0) + row.available);
  }
  const lowStock = stock.filter(row => row.available <= (row.minStock ?? row.product.minStock));
  return {
    totalProducts: products, totalStores: stores,
    available: stock.reduce((total, row) => total + row.available, 0),
    lowStockCount: lowStock.length,
    stockByLocation: [...byLocation].map(([label, value]) => ({ label, value })),
    stockByCategory: [...byCategory].map(([label, value]) => ({ label, value })),
    lowStock: lowStock.slice(0, 8),
    activities: recent ?? movements.map(({ id, type, user, createdAt }) => ({
      id, action: movementLabel(type), module: "Inventario", user, createdAt,
    })),
    notifications: notices, movements,
  };
}
