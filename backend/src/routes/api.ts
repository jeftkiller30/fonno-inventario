import { retiredModules, isInventoryPermission } from "../services/inventory-scope.js";
import { stories } from "./stories.js";

import { raw, Router } from "express";

import { z } from "zod";

import { db, transaction } from "../config/db.js";

import { authenticate, authorize } from "../middlewares/auth.js";

import { allow, can, managesAllTransfers, roleAllowsPermission, scoped } from "../services/access.js";

import { audit } from "../services/audit.js";

import { check } from "../utils/errors.js";

import { list, detail, save, config } from "../services/catalog.js";

import { dashboard } from "../services/dashboard.js";

import {
  transferSchema,
} from "../validators/schemas.js";


import { createTransfer, requestTransfer, transferAction } from "../services/transfers.js";




import { reports } from "./reports.js";
import { stockOuts } from "./stock-outs.js";
import { storeProductImage } from "../services/product-images.js";
import { importProducts, productImportTemplate, xlsxMimeType } from "../services/product-import.js";

export const api = Router();
api.use(authenticate);

api.use((req, res, next) => {
  if (retiredModules.includes(req.path.split("/")[1])) {
    res.status(404).json({ message: "Este módulo no forma parte del sistema de inventario." });
    return;
  }
  next();
});
api.use(stories);

api.post("/product-images", authorize("products:write"), async (req, res) => {
  const body = z.object({ image: z.string().max(700000) }).strict().parse(req.body);
  res.status(201).json(await storeProductImage(body.image));
});

api.get("/dashboard", authorize("dashboard:read"), async (req, res) =>
  res.json(await dashboard(req.actor)),
);

api.get("/company", async (_req, res) => {
  const s = await db.setting.findUnique({ where: { id: "company" } });
  res.json({ name: s?.name, logo: s?.logo, minStock: s?.minStock });
});

api.get("/lookups", async (req, res) => {
  const a = req.actor;
  const settings = await db.setting.findUnique({
    where: { id: "company" },
    select: { minStock: true, allowStoreTransfers: true },
  });
  const ownLocation = a.locationId || "__none__";
  const locationFilter = managesAllTransfers(a) || can(a, "transfers:write")
    ? { kind: { in: ["WAREHOUSE", "STORE"] } }
    : can(a, "inventory:read")
      ? { kind: "STORE" }
      : { id: ownLocation };
  const catalogFilters = ["products", "inventory", "product-units", "reports", "transfers"]
    .some(module => can(a, module + ":read"));
  const [
    products,
    categories,
    brands,
    locations,
    suppliers,
    roles,
    reportUsers,
  ] = await Promise.all([
    can(a, "products:read")
      ? db.product.findMany({
          where: { active: true },
          orderBy: { name: "asc" },
          take: 1000,
        })
      : [],
    catalogFilters || can(a, "categories:read")
      ? db.category.findMany({ where: { active: true }, select: { id: true, name: true } })
      : [],
    catalogFilters || can(a, "brands:read")
      ? db.brand.findMany({ where: { active: true }, select: { id: true, name: true } })
      : [],

    db.location.findMany({
      where: { active: true, ...locationFilter },
      select: { id: true, name: true, kind: true },
    }),
    can(a, "suppliers:read")
      ? db.supplier.findMany({ where: { active: true }, take: 1000 })
      : [],
    can(a, "users:write") ? db.role.findMany() : [],
    can(a, "reports:read")
      ? db.user.findMany({
          where: scoped(a) ? { locationId: ownLocation } : {},
          select: { id: true, name: true, surname: true },
        })
      : [],
  ]);
  res.json({
    products,
    categories,
    brands,
    locations,
    suppliers,
    roles,
    defaults: settings && { minStock: settings.minStock, allowStoreTransfers: settings.allowStoreTransfers },
    reportUsers,
  });
});

api.post("/transfers", authorize("transfers:write"), async (req, res) =>
  res
    .status(201)
    .json(await createTransfer(req.actor, transferSchema.parse(req.body))),
);

api.post("/transfers/request", authorize("transfers:write"), async (req, res) =>
  res.status(201).json(await requestTransfer(req.actor, req.body)),
);

api.post("/transfers/:id/:action", async (req, res) =>
  res.json(
    await transferAction(
      req.actor,
      String(req.params.id),
      String(req.params.action),
      req.body,
    ),
  ),
);

api.get("/permissions", authorize("roles:read"), async (req, res) => {
  const roleId = z.string().optional().parse(req.query.roleId);
  const role = roleId
    ? await db.role.findUnique({ where: { id: roleId }, select: { code: true } })
    : null;
  check(!roleId || role, "Rol no encontrado.", 404);
  const permissions = await db.permission.findMany({ orderBy: { code: "asc" } });
  res.json(permissions.filter(p => role
    ? roleAllowsPermission(role.code, p.code) : isInventoryPermission(p.code)));
});

api.put(
  "/roles/:id/permissions",
  authorize("roles:write"),
  async (req, res) => {
    const b = z
      .object({ permissionIds: z.array(z.string()).max(100) })
      .parse(req.body);
    const id = String(req.params.id);

    await transaction(async (tx) => {
      const role = await tx.role.findUnique({ where: { id } });
      check(
        role && role.code !== "GENERAL",
        "Los permisos del administrador general no se pueden quitar.",
      );
      const permissionIds = [...new Set(b.permissionIds)];
      const permissions = await tx.permission.findMany({ where: { id: { in: permissionIds } } });
      check(permissions.length === permissionIds.length &&
        permissions.every(p => roleAllowsPermission(role.code, p.code)),
        "Uno o más permisos no corresponden a este rol.", 422);
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      await tx.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({
          roleId: id,
          permissionId,
        })),
      });
      await audit(tx, req.actor.id, "PERMISSIONS", "roles", id, undefined, b);
    });
    res.json({ message: "Permisos actualizados." });
  },
);

api.use("/reports", reports);
api.use("/stock-outs", stockOuts);

api.get("/products/import-template.xlsx", authorize("products:write"), async (_req, res) => {
  const template = await productImportTemplate();
  res.attachment("plantilla-productos.xlsx").send(template);
});

api.post(
  "/products/import.xlsx",
  authorize("products:write"),
  raw({ type: xlsxMimeType, limit: "1mb", inflate: false }),
  async (req, res) => {
    check(Buffer.isBuffer(req.body) && req.body.length > 0, "Seleccione un archivo Excel .xlsx válido.", 415);
    res.status(201).json(await importProducts(req.actor, req.body));
  },
);

api.get("/:module", async (req, res) => {
  const m = String(req.params.module);
  allow(req.actor, (m === "movements" ? "inventory" : m) + ":read");
  check(config[m], "Módulo no encontrado.", 404);
  res.json(await list(req.actor, m, req.query));
});

api.get("/:module/:id", async (req, res) => {
  const m = String(req.params.module);
  allow(req.actor, (m === "movements" ? "inventory" : m) + ":read");
  res.json(await detail(req.actor, m, String(req.params.id)));
});

api.post("/:module", async (req, res) => {
  const m = String(req.params.module);
  allow(req.actor, m + ":write");
  res.status(201).json(await save(req.actor, m, undefined, req.body));
});

api.put("/:module/:id", async (req, res) => {
  const m = String(req.params.module);
  allow(req.actor, m + ":write");
  res.json(await save(req.actor, m, String(req.params.id), req.body));
});

api.delete("/:module/:id", async (req, res) => {
  const m = String(req.params.module);
  allow(req.actor, m + ":write");
  check(
    [
      "products",
      "categories",
      "brands",
      "suppliers",
      "users",
    ].includes(m),
    "Operación no disponible.",
    405,
  );
  if (m === "categories" || m === "brands") {
    const id = String(req.params.id);
    const category = m === "categories";
    const label = category ? "categoría" : "marca";
    await transaction(async (tx) => {
      const record = category
        ? await tx.category.findUnique({ where: { id } })
        : await tx.brand.findUnique({ where: { id } });
      check(record, "Registro no encontrado.", 404);
      const linked = await tx.product.findFirst({
        where: category ? { categoryId: id } : { brandId: id },
        select: { id: true },
      });
      check(!linked, `No se puede eliminar la ${label} porque tiene productos asociados.`, 409);
      if (category) await tx.category.delete({ where: { id } });
      else await tx.brand.delete({ where: { id } });
      await audit(tx, req.actor.id, "DELETE", m, id, record);
    });
    res.status(204).end();
    return;
  }
  res.json(await save(req.actor, m, String(req.params.id), { active: false }));
});
