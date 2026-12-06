# Registro de celulares con dos IMEI

El formulario permite elegir marca, modelo, capacidad y color. Las listas de
modelo, capacidad y color incluyen valores del catálogo y una opción Otro para
ingresar valores nuevos. El precio no se solicita; los campos contables anteriores
se conservan internamente y los productos nuevos pueden guardarse con costo cero.

IMEI 1 es obligatorio y requiere 15 dígitos. IMEI 2 es opcional y también requiere
15 dígitos si se completa. Ambos pertenecen a una sola UnidadProducto: se suma
una unidad al stock, no dos. Se pueden buscar ambos desde IMEI y unidades.
PostgreSQL impide reutilizar cualquiera de los dos IMEI en otro registro, incluso
cuando un ingreso se realiza desde otra operación o hay solicitudes simultáneas.

Los lectores USB/Bluetooth que emulan teclado escriben en el campo enfocado.
Enter en IMEI 1 pasa a IMEI 2 y Enter en IMEI 2 pasa al lugar de ingreso sin
enviar el formulario. No se usa cámara ni se requieren permisos de cámara.
El equipo físico no se ha probado; se admite el protocolo de teclado habitual.

El lugar de ingreso muestra tiendas y bodegas activas autorizadas para el usuario.
Inicia vacío en Seleccionar, incluso si hay una sola opción. El backend valida
la ubicación y los permisos nuevamente dentro de la transacción.

Migración aplicada: 20261106000100_dual_imei. Respaldo completo anterior en
backups/dual-imei-2026-11-06/. Los registros previos conservan su IMEI y reciben
IMEI 2 nulo. Las pruebas se realizan en PostgreSQL temporal y no crean equipos
ficticios en la base de trabajo.
