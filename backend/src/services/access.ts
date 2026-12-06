import type { Prisma } from "@prisma/client";
import { isInventoryPermission } from "./inventory-scope.js";
import type { Actor } from "../types/auth.js";

import { check } from "../utils/errors.js";

export function can(a: Actor, permission: string) {
  return roleAllowsPermission(a.role, permission) &&
    (a.role === "GENERAL" || a.permissions.includes(permission));
}

const administratorModules = new Set(["users", "roles", "audit", "settings"]);
const administratorActions = new Set(["stores:write", "inventory:write"]);

export function roleAllowsPermission(role: Actor["role"], permission: string) {
  if (!isInventoryPermission(permission)) return false;
  if (role === "GENERAL") return true;
  if (administratorModules.has(permission.split(":")[0]) || administratorActions.has(permission)) return false;
  if (role === "SELLER" && permission.startsWith("replenishments:")) return false;
  return role !== "MANAGER" || defaultPermissions.MANAGER.includes(permission);
}

export function hasAssignedLocation(
  role: Actor["role"],
  location: { kind: string; active: boolean } | null,
) {
  return role === "GENERAL" ||
    Boolean(location?.active && location.kind === (role === "WAREHOUSE" ? "WAREHOUSE" : "STORE"));
}

export function scoped(a: Actor) {
  return a.role !== "GENERAL";
}

export function locationAccess(a: Actor, id: string) {
  check(
    !scoped(a) || a.locationId === id,
    "No tiene acceso a esta ubicación.",
    403,
  );
}

export function locationWhere(a: Actor) {
  return scoped(a) ? { locationId: a.locationId || "__none__" } : {};
}

export function managesAllTransfers(a: Actor) {
  return a.role === "GENERAL" || a.role === "WAREHOUSE";
}

export function inventoryLocationWhere(a: Actor): Prisma.InventoryWhereInput {
  return managesAllTransfers(a) ? {} : { location: { kind: "STORE" } };
}

export function allow(a: Actor, p: string) {
  check(can(a, p), "No tiene permiso para esta acción.", 403);
}

export const modules = [
  "dashboard",
  "products",
  "categories",
  "brands",
  "inventory",
  "product-units",
  "warehouses",
  "stores",
  "suppliers",
  "transfers",
  "customers",
  "sales",
  "payments",
  "reservations",
  "returns",
  "warranties",
  "reports",
  "users",
  "roles",
  "audit",
  "notifications",
  "settings",
  "replenishments",
  "stock-counts",
  "discount-requests",
  "invoices",
].filter(isInventoryPermission);

export const stockOutWrite = "stock-outs:write";

export const defaultPermissions: Record<string, string[]> = {
  GENERAL: [...modules.flatMap((m) => [`${m}:read`, `${m}:write`]), stockOutWrite],

  WAREHOUSE: [
    "dashboard",
    "products",
    "categories",
    "brands",
    "inventory",
    "product-units",
    "warehouses",
    "stores",
    "suppliers",
    "transfers",
    "reports",
    "notifications",
  ]
    .map((m) => `${m}:read`)
    .concat(
      [
        "products",
        "categories",
        "brands",
        "suppliers",
        "transfers",
        "product-units",
      ].map((m) => `${m}:write`),
    )
    .concat([
      "transfers:receive",
      "replenishments:read",
      "replenishments:write",
      "stock-counts:read",
      "stock-counts:write",
    ]),

  MANAGER: [
    "dashboard",
    "products",
    "categories",
    "brands",
    "inventory",
    "product-units",
    "stores",
    "transfers",
    "customers",
    "sales",
    "reservations",
    "reports",
    "notifications",
  ]
    .map((m) => `${m}:read`)
    .concat([
      "transfers:receive",
      "transfers:write",
      stockOutWrite,
      "reservations:write",
      "returns:read",
      "returns:write",
      "warranties:read",
      "warranties:write",
      "replenishments:read",
      "replenishments:write",
      "invoices:read",
    ]),

  SELLER: [
    "dashboard",
    "products",
    "categories",
    "brands",
    "inventory",
    "product-units",
    "stores",
    "customers",
    "sales",
    "payments",
    "reservations",
    "notifications",
  ]
    .map((m) => `${m}:read`)
    .concat(
      ["customers", "sales", "payments", "reservations"].map(
        (m) => `${m}:write`,
      ),
    )
    .concat([
      "transfers:read",
      "transfers:write",
      "transfers:receive",
      "discount-requests:read",
      "discount-requests:write",
      "invoices:read",
    ]),
};

for (const role of Object.keys(defaultPermissions)) {
  defaultPermissions[role] = defaultPermissions[role].filter(isInventoryPermission);
}
