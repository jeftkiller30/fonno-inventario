// Los módulos retirados permanecen bloqueados incluso para el administrador.
export const retiredModules = ['sales', 'payments', 'customers', 'reservations', 'returns', 'warranties', 'discount-requests', 'invoices', 'purchases'];
export function isInventoryPermission(permission: string) {
  return !retiredModules.includes(permission.split(':')[0]);
}
