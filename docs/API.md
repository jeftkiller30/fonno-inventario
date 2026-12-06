# API REST

Base: `http://localhost:3000/api`. Enviar `Authorization: Bearer <token>` y JSON. Las respuestas de error contienen `message`; los errores de validación incluyen `errors` con `field` y `message`.

## Autenticación

- `POST /auth/login`: `{username,password}` → `{token}`.
- `GET /auth/me`: perfil, rol, permisos y ubicación.
- `POST /auth/logout`: revoca la sesión.
- `POST /auth/change-password`: `{currentPassword,password}`.
- `POST /auth/forgot-password`: `{email}`. En desarrollo habilitado devuelve `developmentToken`; nunca con `NODE_ENV=production`.
- `POST /auth/reset-password`: `{token,password}`. Token de un uso, válido 15 minutos.
- `GET /health`: comprueba conexión con PostgreSQL.

## Lectura y catálogos

`GET /:module` → `{data,total,page,limit}`. `GET /:module/:id` consulta el detalle con el mismo control de acceso.

Módulos: `products`, `categories`, `brands`, `product-units`, `inventory`, `movements`, `warehouses`, `stores`, `suppliers`, `purchases`, `sales`, `payments`, `transfers`, `customers`, `reservations`, `returns`, `warranties`, `users`, `roles`, `audit`, `notifications`, `settings`.

Filtros aplicables: `search`, `page`, `limit` (máximo 1000), `locationId`, `status`, `productId`, `categoryId`, `brandId`, `userId`, `customerId`, `supplierId`, `from`, `to`, `sort`, `order`. No todos los filtros corresponden a todos los recursos. Los usuarios limitados a ubicación no pueden ampliar su alcance usando filtros o IDs.

`POST /:module` crea y `PUT /:module/:id` edita los catálogos `products`, `categories`, `brands`, `suppliers`, `customers`, `users`. Tiendas y configuración permiten edición. `DELETE` aplica baja lógica únicamente a catálogos compatibles. No se permite editar el stock con un CRUD genérico.

`GET /lookups` entrega opciones autorizadas para formularios. `GET /company` devuelve nombre, logo y mínimo predeterminado. `GET /dashboard` devuelve KPIs, stock por ubicación/categoría, ventas mensuales, más vendidos, alertas, actividades y movimientos.

## Operaciones transaccionales

### Compras

`POST /purchases`:

```json
{"supplierId":"ID","locationId":"ALMACEN_ID","lines":[{"productId":"ID","quantity":2,"price":1000}]}
```

`POST /purchases/:id/send`, `/cancel` o `/receive`:

```json
{"units":[{"productId":"ID","imei":"999000000000001","serial":"SERIE-OPCIONAL"},{"productId":"ID","imei":"999000000000002"}]}
```

`POST /purchases/:id/return`:

```json
{"productId":"ID","quantity":1,"unitIds":["UNIDAD_ID"],"reason":"Defecto de origen"}
```

### Transferencias

`POST /transfers`:

```json
{"originId":"ID","destinationId":"ID","notes":"Observación","lines":[{"productId":"ID","quantity":1,"unitIds":["UNIDAD_ID"]}]}
```

`POST /transfers/:id/send`, `/receive`, `/reject` o `/cancel`. El permiso `transfers:receive` y la ubicación de destino se comprueban al recibir o rechazar.

### Ventas y pagos

`POST /sales`:

```json
{"customerId":"ID","locationId":"TIENDA_ID","discount":0,"lines":[{"productId":"ID","quantity":1,"unitIds":["UNIDAD_ID"]}],"payments":[{"method":"Yape","amount":1599,"reference":"OP-001"}]}
```

El precio se toma de PostgreSQL; `payments` debe sumar exactamente el total. Métodos: Efectivo, Tarjeta, Yape, Plin, Transferencia. Para accesorios se omite `unitIds`. No hay un endpoint para duplicar pagos de una venta pagada; el pago forma parte de la venta.

### Reservas

`POST /reservations`: `{customerId,unitId,expiresAt}`. Fecha ISO futura.

`POST /reservations/:id/cancel`. Al vender el IMEI al cliente correcto, su reserva activa se convierte en venta. Una reserva vencida no se puede vender hasta que el proceso de vencimientos libere la unidad.

### Devoluciones y garantías

`POST /returns` o `/warranties`: `{saleId,saleDetailId,unitId?,quantity,reason,description?,observation?}`. Un celular requiere `unitId` y cantidad 1. Para un celular también se puede omitir `saleDetailId`: se obtiene de la unidad vendida.

`POST /returns/:id/resolve` o `/warranties/:id/resolve`: `{status,resolution,restock}`.

Transiciones: REGISTERED → IN_REVIEW / APPROVED / REJECTED; IN_REVIEW → APPROVED / REJECTED; APPROVED → FINALIZED. Solo una devolución finalizada permite `restock:true`.

## Roles

`GET /permissions`; `PUT /roles/:id/permissions` con `{permissionIds:[]}`. Los permisos del administrador general no se pueden retirar. Los roles son exactamente GENERAL, WAREHOUSE, MANAGER, SELLER.

## Reportes

`GET /reports/:type` devuelve `{data,total}`. Añadir `format=xlsx` o `format=pdf` descarga el reporte respetando permisos y filtros.

Tipos: inventory, store-stock, warehouse-stock, low-stock, best-selling, low-rotation, sales, sales-by-store, sales-by-user, purchases, suppliers, transfers, movements, reservations, returns, warranties.

## Errores y concurrencia

401 sesión inválida; 403 permiso o ubicación no autorizados; 404 registro no visible/no encontrado; 409 conflicto de IMEI, stock, concurrencia o documento procesado; 422 validación; 429 límite de solicitudes. Las transacciones serializables reintentan hasta tres conflictos de serialización y nunca dejan una venta o recepción parcialmente aplicada.
