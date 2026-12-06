# Adaptación a las historias de usuario de FONNO

Fuente: documento «AÑO DE LA ESPERANZA Y EL FORTALECIMIENTO DE LA DEMOCRACIA», 30 historias de usuario. Se conservan las tres tiendas por indicación del usuario. Se incorpora el rol Cajero. No hay proveedor de facturación contratado/configurado.

## Funciones y ubicación

| Historia | Función | Dónde se usa |
|---|---|---|
| HU01 | Celular con marca, modelo, color, capacidad, precio e IMEI inicial único. Ingreso atómico de una unidad al almacén. Accesorios sin IMEI. | Productos → Registrar producto |
| HU02 | Compra con proveedor, fecha, cantidades e IMEI al recibir. La confirmación incrementa stock una sola vez. | Compras → Recepcionar |
| HU03 | Cantidad disponible y reservada del almacén, filtros por marca y modelo. | Inventario, ubicación Almacén Central |
| HU04 | Stock de la tienda asignada, actualización automática cada 15 segundos mientras la página está visible. | Inventario |
| HU05 | Transferencia con descuento de origen al enviar e ingreso en destino al confirmar. | Transferencias |
| HU06 | Reportar diferencia antes de recibir; el almacén registra su resolución antes de permitir recepción. | Transferencias → Reportar diferencia / Resolver diferencia |
| HU07 | Solicitud de producto y cantidad, aprobación/rechazo por almacén o administrador. Aprobar no mueve stock: después se prepara la transferencia. | Reposiciones |
| HU08 | Venta con stock validado, asociación de IMEI y cliente, resumen interno descargable y registro de comprobante pendiente. | Ventas |
| HU09 | Búsqueda por IMEI y modelo, con ubicación y disponibilidad. Se respeta el alcance de tienda exigido por HU25. | Buscador, Inventario, IMEI y unidades |
| HU10 | Proveedor con RUC único, razón social, teléfono y correo. | Proveedores |
| HU11 | Orden pendiente y recepción que actualiza existencias. «Recibida» representa la compra completada. | Compras |
| HU12 | Mínimo específico por producto y local; si no se configura se usa el del catálogo. | Inventario → Stock mínimo (administrador) |
| HU13 | Alertas por mínimo efectivo del local; dashboard y reporte de stock bajo. | Dashboard, Notificaciones, Reportes |
| HU14 | Límite porcentual de descuento y autorización de administrador si se excede. La autorización queda vinculada a cliente, tienda, vendedor, productos, IMEI, cantidades, precios y monto; vence en una hora y se usa una vez. | Configuración, Ventas, Descuentos |
| HU15 | Rol Cajero y hasta cinco pagos por venta; suma exacta en el servidor. | Usuarios, Ventas → Agregar pago dividido |
| HU16 | Reporte por tienda y fechas con total, número de ventas y productos principales. | Reportes → Ventas por tienda |
| HU17 | Inventario consolidado por producto con columnas de locales, total y reservado; PDF/Excel. | Reportes → Inventario general |
| HU18 | Devolución vinculada a venta, motivo y reposición al finalizar si es apta para reventa. Encargado de tienda habilitado. | Devoluciones |
| HU19 | Garantía con reemplazo disponible del mismo producto; IMEI original defectuoso, nuevo IMEI vendido y ambos vinculados al historial original. | Garantías → Aprobar → Resolver / Finalizada |
| HU20 | Categorías editables y desactivables; categoría obligatoria por producto. | Productos → Categorías |
| HU21 | Registro de boleta/factura pendiente, serie/correlativo propuestos, datos congelados de venta y cola de reintento. Emisión real pendiente de proveedor. | Comprobantes |
| HU22 | Cambios de precio conservan valor anterior/nuevo, fecha y usuario. | Productos → Editar / Detalle |
| HU23 | Baja con stock cero; bloqueo si hay existencias, reservas o unidades en transferencia. Se conserva historial. | Productos → Editar → Activo |
| HU24 | Conteo disponible por producto/local; diferencia revisable, confirmación única, bloqueo si cambió el inventario. IMEI no encontrados quedan no disponibles. | Conteos físicos |
| HU25 | Usuarios con rol y local; autorización de servidor y alcance por tienda. | Usuarios y Roles |
| HU26 | Bloqueo de 15 minutos tras tres intentos fallidos y cierre por 30 minutos de inactividad. Contraseñas protegidas y sesiones revocables. | Inicio de sesión |
| HU27 | Búsqueda de cliente por nombre, DNI o teléfono e historial con productos, fecha e IMEI. | Clientes → Detalle |
| HU28 | Cliente con DNI único; si ya existe se indica quién está registrado y su contacto. | Clientes |
| HU29 | Productos ordenados por unidades vendidas, filtros de tienda y fecha. | Reportes → Más vendidos |
| HU30 | Reserva que reduce disponible y libera la unidad al vencer; conversión en venta del mismo cliente. | Reservas |

## Facturación electrónica pendiente

Ningún registro pendiente ni resumen PDF del sistema es una boleta o factura tributaria válida. Los correlativos locales son propuestas: deberán coordinarse con las series y correlativos del proveedor antes de habilitar emisión real. No se envió ninguna venta a un servicio externo.

El adaptador en `backend/src/services/invoices.ts` define un contrato HTTPS de integración, no una integración certificada con un proveedor concreto. Necesita `BILLING_ENDPOINT` y `BILLING_TOKEN`. Envía un identificador estable en `Idempotency-Key` y solo marca emitido si recibe `{accepted: true, reference: "identificador"}`. El servicio del proveedor o un puente específico debe implementar ese contrato, validar los datos tributarios y deduplicar por ese identificador. Las fallas conservan la venta y programan reintentos de 1 a 60 minutos. Con proveedor sin configurar no se hacen envíos ni se incrementan intentos. Se probaron rechazo y aceptación simulados exclusivamente en una base de pruebas.

## Datos y operación

Las tablas anteriores mantienen sus nombres en español. Se añaden `HistorialPrecio`, `SolicitudReposicion`, `ConteoInventario`, `AutorizacionDescuento` y `Comprobante`. Las migraciones agregan campos y permisos, sin borrar productos ni reiniciar existencias. Las cuentas anteriores se conservan; el rol Cajero se puede asignar desde Usuarios. La cuenta de ejemplo `cajero` solo se genera al sembrar una instalación nueva.

Las ventas anteriores no se envían ni se convierten automáticamente en comprobantes nuevos. Los cambios de precio anteriores permanecen en la auditoría; el historial específico comienza con esta actualización. Los celulares existentes conservan sus datos: color y capacidad faltantes pueden completarse al editar. Los conteos incluyen unidades disponibles, no las reservadas; un IMEI desconocido debe registrarse mediante el ingreso correspondiente antes de incorporarlo al conteo.

## Validación

Pruebas de integración en una base PostgreSQL temporal cubren compras, ventas concurrentes, transferencias, aislamiento por tienda, diferencias de recepción, reposiciones, mínimos, descuentos, pagos divididos, garantías, conteos, historial de precios, facturación pendiente/reintentos y seguridad. Las pruebas de frontend comprueban rutas y componentes independientes, servicios HTTP, cálculos y controles de formulario. La emisión real necesita pruebas de homologación con el proveedor elegido.
