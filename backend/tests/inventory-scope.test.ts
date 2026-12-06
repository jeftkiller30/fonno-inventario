import { test } from 'node:test';
import assert from 'node:assert/strict';
import { can, defaultPermissions, hasAssignedLocation, modules, roleAllowsPermission, stockOutWrite } from '../src/services/access.js';
import { retiredModules, isInventoryPermission } from '../src/services/inventory-scope.js';
import type { Actor } from '../src/types/auth.js';

test('Inventario: ventas y módulos dependientes no se habilitan ni para el administrador', () => {
  for (const role of ['GENERAL', 'SELLER', 'MANAGER']) {
    const actor = { role, permissions: retiredModules.map(m => m + ':write') } as Actor;
    for (const module of retiredModules) {
      assert.equal(can(actor, module + ':write'), false);
      assert.equal(isInventoryPermission(module + ':read'), false);
      assert.ok(!modules.includes(module));
    }
  }
  assert.equal(can({ role: 'GENERAL', permissions: [] } as unknown as Actor, 'inventory:read'), true);
});

test('Salidas de stock: el encargado usa un permiso específico sin adquirir permisos de inventario general', () => {
  const manager = { role: 'MANAGER', permissions: defaultPermissions.MANAGER } as Actor;
  const seller = { role: 'SELLER', permissions: defaultPermissions.SELLER } as Actor;
  assert.equal(can(manager, stockOutWrite), true);
  assert.equal(can(manager, 'inventory:write'), false);
  assert.equal(can(seller, stockOutWrite), false);
  assert.equal(can({ ...seller, permissions: [...seller.permissions, stockOutWrite] }, stockOutWrite), true);
});

test('Los permisos heredados no amplían el acceso administrativo ni el alcance del encargado', () => {
  const administration = ['users:read', 'roles:write', 'audit:read', 'settings:write', 'stores:write', 'inventory:write'];
  for (const role of ['MANAGER', 'SELLER', 'WAREHOUSE'] as const) {
    const staff = { role, permissions: administration } as Actor;
    for (const permission of administration) assert.equal(can(staff, permission), false);
  }
  for (const permission of administration) assert.equal(roleAllowsPermission('GENERAL', permission), true);
  assert.equal(roleAllowsPermission('MANAGER', 'products:write'), false);
  assert.equal(roleAllowsPermission('MANAGER', 'suppliers:read'), false);
  assert.equal(roleAllowsPermission('MANAGER', 'transfers:receive'), true);
  assert.equal(roleAllowsPermission('WAREHOUSE', 'products:write'), true);
});

test('La cuenta operativa requiere la ubicación activa correspondiente a su rol', () => {
  assert.equal(hasAssignedLocation('GENERAL', null), true);
  assert.equal(hasAssignedLocation('MANAGER', null), false);
  assert.equal(hasAssignedLocation('MANAGER', { kind: 'WAREHOUSE', active: true }), false);
  assert.equal(hasAssignedLocation('MANAGER', { kind: 'STORE', active: false }), false);
  assert.equal(hasAssignedLocation('MANAGER', { kind: 'STORE', active: true }), true);
  assert.equal(hasAssignedLocation('WAREHOUSE', { kind: 'WAREHOUSE', active: true }), true);
});
