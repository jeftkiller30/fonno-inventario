# Alcance: sistema de inventario

Se retiraron del frontend las páginas, rutas y configuraciones de Ventas, Pagos,
Clientes, Reservas, Descuentos, Comprobantes y los casos de Devoluciones y Garantías
que exigían una venta. La URL anterior de ventas redirige al dashboard. Se quitó
también la herramienta de navegador que abría el formulario de venta.

El dashboard muestra productos, unidades disponibles, tiendas y alertas de stock.
Conserva los gráficos de stock por ubicación y categoría, movimientos y accesos
a compras, productos y transferencias. Los reportes operativos conservan PDF y Excel.
Productos registra los datos del catálogo y el stock. Los precios se gestionan en el sistema de ventas.

El backend bloquea los módulos comerciales para todos los roles, oculta sus permisos
y deja de procesar facturación electrónica. Los permisos predeterminados también
se filtran. El 18 de octubre de 2026 se retiraron también las diez tablas comerciales
con autorización del usuario y respaldo completo de PostgreSQL. Se conserva la
trazabilidad del inventario, compras, transferencias y devoluciones al proveedor.
La migración impide ejecutarse si encuentra reservas activas o stock reservado.
El proceso antiguo de reservas y los servicios comerciales ya se retiraron del backend.

Verificación: compilación de frontend y backend, pruebas de frontend, prueba de
permisos del backend y revisión del menú, dashboard y reportes en el navegador.
La integración completa usa una base temporal `fonno_test_*`; la limpieza se verificó
con la migración aplicada en PostgreSQL temporal y comparando las huellas del
inventario real antes y después. Consulte LIMPIEZA-2026-10-18.md para recuperar respaldos.
