# Tablas de PostgreSQL

Los nombres visibles en pgAdmin estan en espanol. Prisma conserva los nombres internos de los modelos mediante `@@map`, y los nombres de las restricciones existentes mediante `map`. Las columnas conservan sus nombres actuales.

| Nombre anterior | Tabla actual |
|---|---|
| Role | Rol |
| Permission | Permiso |
| RolePermission | PermisoRol |
| User | Usuario |
| Session | Sesion |
| PasswordReset | RestablecimientoContrasena |
| Location | Ubicacion |
| Store | Tienda |
| Warehouse | Almacen |
| Category | Categoria |
| Brand | Marca |
| Product | Producto |
| ProductUnit | UnidadProducto |
| Inventory | Inventario |
| InventoryMovement | MovimientoInventario |
| Supplier | Proveedor |
| Purchase | Compra |
| PurchaseDetail | DetalleCompra |
| Customer | Cliente |
| Sale | Venta |
| SaleDetail | DetalleVenta |
| Payment | Pago |
| Transfer | Transferencia |
| TransferDetail | DetalleTransferencia |
| TransferUnit | UnidadTransferencia |
| Reservation | Reserva |
| Return | Devolucion |
| Warranty | Garantia |
| AuditLog | RegistroAuditoria |
| Notification | Notificacion |
| Setting | Configuracion |
| SupplierReturn | DevolucionProveedor |
| SupplierReturnUnit | UnidadDevolucionProveedor |
| SaleUnit | UnidadVenta |

`_prisma_migrations` es una tabla tecnica administrada por Prisma y conserva su nombre. Para actualizar la lista en pgAdmin, haz clic derecho en Tablas y selecciona Actualizar.
