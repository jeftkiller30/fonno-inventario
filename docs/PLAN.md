# Plan y arquitectura

1. Base: Angular standalone + Express TypeScript + Prisma PostgreSQL; autenticación JWT, bcrypt, permisos y alcance por ubicación.
2. Catálogos e inventario: productos, unidades IMEI únicas, stock por ubicación, Kardex y auditoría.
3. Compras y transferencias: documentos y recepción transaccional.
4. Clientes, ventas, pagos y reservas: control de stock concurrente mediante transacciones serializables.
5. Devoluciones, garantías, reportes exportables, notificaciones y configuración.
6. Dashboard API con el lenguaje visual FONNO de la referencia.
7. Migraciones, seed, compilación, lint y pruebas de integración contra PostgreSQL.

Las ubicaciones unifican almacén y tiendas, con tablas Store y Warehouse para su identidad. Inventory almacena cantidades disponibles/reservadas; ProductUnit permite seguir cada IMEI. Los documentos conservan líneas y precios históricos. Movimientos y auditoría se escriben en la misma transacción de negocio. Roles y permisos se consultan desde la base en cada solicitud; el JWT solo identifica una sesión revocable.

Entrega local conforme a los comandos solicitados; no se publica la base ni las credenciales de desarrollo en un servicio externo.
