# Tiendas y logos

Actualización posterior: por pedido del usuario, los nombres actuales son únicamente
FONNO Importaciones, FONNO Express y HIO. Se quitaron los sufijos geográficos de
PostgreSQL, del seed, de las etiquetas y de las filas de tiendas. Los identificadores
y relaciones se conservan. Los nombres previos se respaldaron en
`backups/tiendas-sin-zonas-2026-10-19/`.

Se identificaron las tiendas existentes, conservando sus identificadores,
usuarios, existencias y relaciones:

- Tienda Centro: FONNO Importaciones · Centro.
- Tienda Norte: FONNO Express · Norte.
- Tienda Sur: HIO · Sur.

Los originales suministrados por el usuario se copiaron sin modificar a
`frontend/src/assets/stores/`. La identidad visual se muestra en Tiendas y en
las etiquetas HTML bajo las barras de Stock por ubicación. El Almacén Central
se mantiene separado con su icono. La carga inicial también usa los nombres
comerciales y reconoce los nombres anteriores para evitar duplicados.

El usuario autorizó retirar también los accesorios de la ubicación de prueba:
20 cables IP03-CABLE y 3 cargadores IP03-CARGADOR. Se registraron movimientos
TEST_STOCK_REMOVAL por -20 y -3 y se dieron de baja ambos productos. Las dos
ubicaciones PRUEBA IP03 quedaron inactivas para conservar sus referencias y el
historial; ya no aparecen en Tiendas, Almacenes, Inventario activo ni dashboard.
Las bajas siguen siendo consultables en el filtro Eliminados / inactivos.

El stock global pasó de 199 a 176, sin alterar los 126 IMEI. El gráfico muestra:
Almacén Central 85, FONNO Importaciones Centro 42, FONNO Express Norte 28, HIO Sur 21.

Respaldo completo anterior al cambio:
`backups/tiendas-2026-10-19/antes-tiendas.dump`, verificado con pg_restore --list.
El resumen de la transacción está en resultado.json, junto al respaldo.
Para recuperar, restaurar primero en una base separada y revisar las bajas,
sin sobrescribir la base activa. Los archivos originales de logos permanecen
en la carpeta Descargas del usuario.

Validación: compilaciones de frontend y backend; 46 pruebas frontend y 23
backend (incluye la exclusión de ubicaciones archivadas y nombres comerciales).
verify-store-branding.mjs comprueba los datos reales, total de tiendas, barras,
stock, IMEI y exclusión de los productos de prueba del catálogo activo.
