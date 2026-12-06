import "@angular/compiler";
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Route } from "@angular/router";
import { AuthService } from "../src/app/core/services/auth.service";
import { routes } from "../src/app/routes";
import { modules } from "../src/app/core/models/catalog.config";
import { inventoryNavigation } from "../src/app/core/models/inventory-navigation";
test("El sistema de inventario no ofrece rutas ni formularios de módulos retirados", () => {
  const shell = routes.find(r => r.path === "");
  for (const module of ["sales", "payments", "customers", "reservations", "returns", "warranties", "discount-requests", "invoices", "purchases"]) {
    assert.equal(shell?.children?.some(r => r.path === module), false, module);
    assert.equal(module in modules, false, module);
  }
});
test("Cada módulo mantiene su URL, su permiso y su componente independiente", async () => {
  const shell = routes.find((r) => r.path === "");
  assert.ok(shell?.canActivate?.length);
  assert.ok(shell.canActivateChild?.length);
  const resolved = new Set();
  for (const module of Object.keys(modules)) {
    const route: Route | undefined = shell.children?.find(
      (r) => r.path === module,
    );
    assert.ok(route?.loadComponent, module + " tiene componente diferido");
    assert.equal(route.data?.["module"], module);
    assert.equal(
      route.data?.["permission"],
      (module === "movements" ? "inventory" : module) + ":read",
    );
    const component = await (route.loadComponent as () => Promise<unknown>)();
    assert.ok(
      !resolved.has(component),
      "No compartir el componente de página de " + module,
    );
    resolved.add(component);
  }
  assert.equal(resolved.size, Object.keys(modules).length);
});

test("Salidas de stock se abre desde Inventario y comparte su permiso de lectura", () => {
  const route = routes.find(r => r.path === "")?.children?.find(r => r.path === "stock-outs");
  assert.ok(route?.loadComponent);
  assert.equal(route.data?.["permission"], "inventory:read");
  assert.ok(inventoryNavigation.some(([path, , permission]) => path === route.path && permission === route.data?.["permission"]));
});

test("El encargado conserva los permisos operativos y rechaza permisos administrativos obsoletos", () => {
  const protectedPermissions = ["users:read", "roles:write", "audit:read", "settings:read", "stores:write", "inventory:write"];
  const operationalPermissions = ["stores:read", "transfers:receive", "stock-outs:write"];
  const permissions = [...protectedPermissions, ...operationalPermissions];
  for (const role of ["MANAGER", "GENERAL"]) {
    const auth = { user: () => ({ role, permissions }) };
    for (const permission of protectedPermissions)
      assert.equal(AuthService.prototype.can.call(auth, permission), role === "GENERAL", permission);
    for (const permission of operationalPermissions)
      assert.equal(AuthService.prototype.can.call(auth, permission), true, permission);
  }
});
