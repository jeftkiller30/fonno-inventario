# Actualización del 24 de septiembre de 2026

Se adaptaron las 30 historias según `ADAPTACION-HISTORIAS-USUARIO.md`, manteniendo pendientes la integración y homologación con un proveedor de facturación electrónica.

- Backend: 24 pruebas aprobadas en PostgreSQL temporal; compilación y lint correctos.
- Frontend: 49 pruebas aprobadas; compilación de producción, tipos y lint correctos.
- Base instalada: migraciones aplicadas, sin diferencias con el esquema Prisma; conservados 8 productos, 4 usuarios, 125 unidades serializadas y 175 unidades disponibles.
- Navegador: acceso real, dashboard, reposiciones y formulario de venta comprobados, sin registrar operaciones de prueba en la base del usuario. El formulario de conteo abrió, pero la revisión de sus listas quedó interrumpida al detenerse los servicios locales. Tras reiniciar, se verificaron por HTTP el acceso y las opciones (8 productos y 4 locales); la herramienta del navegador quedó bloqueada en su página de conexión fallida.
- Se realizó una copia local de la base antes de migrar. Las copias y las credenciales no se incluyen en el ZIP.

Los resultados que siguen documentan las etapas anteriores y sus limitaciones en esas fechas.

# Validación de la entrega

Fecha: 11 de septiembre de 2026. Entorno: Windows, Node 24.14.1, PostgreSQL 18.1 local, Angular 20.3.31 y herramientas Angular 20.3.37, Prisma 6.19.3.

## Comprobaciones realizadas

| Comprobación | Resultado |
| --- | --- |
| Generación Prisma | Correcta |
| Migraciones PostgreSQL | Tres migraciones aplicadas, sin pendientes |
| Backend TypeScript | Compila sin errores |
| Angular producción | Compila sin errores, rutas operativas cargadas de forma diferida |
| Lint backend y frontend | Sin errores |
| Tests backend | 14 pruebas contadas por Node (suite principal + 13 casos), todas aprobadas |
| Tests frontend | 43 pruebas, todas aprobadas |
| Tipos frontend y pruebas | `npm run typecheck` sin errores |
| Dependencias npm | Última auditoría tras actualizar dependencias: 0 vulnerabilidades en ambos proyectos |
| API HTTP y frontend | Verificados por solicitudes HTTP y pruebas de integración |

## Reorganización del frontend

Se generaron los componentes con Angular CLI y se trasladó el código existente a 26 carpetas de pantallas, tres componentes de layout y seis componentes compartidos. Cada componente tiene archivos TS, HTML, SCSS y spec separados. Se conservaron las rutas y las llamadas a la API. Tras el cambio pasaron la compilación de producción, el lint, la comprobación de tipos y las 43 pruebas frontend. Las comprobaciones backend indicadas corresponden a la validación anterior; el backend no se modificó en esta reorganización.

## Evidencia funcional

Las pruebas de integración crean una base PostgreSQL temporal separada, aplican las tres migraciones y el seed. Comprueban autenticación; CRUD y validación de productos; cuatro roles y tres tiendas; aislamiento por tienda; dashboard basado en PostgreSQL; recepción de compra con rollback ante IMEI duplicado; envío y recepción de transferencias; dos ventas simultáneas sobre el mismo IMEI; pagos; stock no negativo; reservas de otro cliente, conversión y vencimiento; devoluciones serializadas y por cantidad; garantías; devoluciones al proveedor; preservación del historial de IMEI; exportaciones PDF/Excel; y revocación de sesión.

Las pruebas frontend verifican cálculos a céntimos, cantidades enteras, IMEI obligatorios y únicos, accesorios por cantidad, envío de JWT y filtros mediante HttpClient, transmisión del carrito y propagación de errores 409 del backend. El backend de pruebas HTTP de Angular sustituye la red únicamente dentro de estas pruebas; la aplicación consume la API real.

## Arranque en el entorno restringido

El compilador nativo de Angular no podía enumerar el directorio padre del perfil de Windows, aunque sí tenía acceso a los archivos autorizados del proyecto. Se usó un alias temporal de unidad hacia **la misma carpeta**, sin copiar ni mover el proyecto:

```powershell
subst R: "RUTA_COMPLETA_A_FONNO_INVENTARIO"
Set-Location R:\
npm run start:local
```

El servidor Angular se ejecuta con `--prebundle=false` para evitar que el optimizador convierta ese alias a una ruta padre no enumerable. En una instalación normal de Windows se puede ejecutar `npm start` dentro del frontend sin ese alias. Si creas manualmente un alias, libéralo con `subst R: /D` después de detener los procesos y salir de esa unidad.

La biblioteca de PostgreSQL embebido consultaba información del usuario que el entorno no permitía. El iniciador Windows utiliza directamente los binarios de PostgreSQL incluidos en la dependencia, con autenticación SCRAM y escucha solo en 127.0.0.1. Se inicializó, migró y probó PostgreSQL real.

## Límites de verificación y configuración externa

- No se ejecutaron pruebas visuales automatizadas ni recorridos con clics en navegador. Se verificaron compilación Angular, servicios HTTP, cálculos y API integrada; el panel abre la aplicación local para revisión del usuario.
- No se configuró SMTP. La recuperación funciona mediante un token de desarrollo o restablecimiento administrativo. Para enviar correos, integrar un proveedor en `backend/src/routes/auth.ts` y deshabilitar `DEV_RECOVERY`.
- Las imágenes se guardan como URL. No hay servicio de subida de archivos.
- Los selectores cargan hasta 1000 opciones; los reportes tienen límites explícitos de filas. Las tablas principales paginan desde la API.
- Se incluyen herramientas WebMCP opcionales para consultar inventario y abrir una venta. Su validación en un navegador con WebMCP no estuvo disponible; no son necesarias para usar la aplicación.
- El registro del pago no conecta con una pasarela ni acredita movimientos bancarios. El vendedor confirma que recibió el pago antes de registrar la venta.

## Conservación de datos

La instalación actual usa PostgreSQL del equipo, en 127.0.0.1:5432, base `fonno_inventory`. `backend/.env` contiene la conexión y claves. La antigua base embebida en `backend/.postgres` se conserva por separado. El ZIP incluye código fuente, migraciones y pruebas; excluye credenciales, bases, copias de seguridad, dependencias y compilados. En otro equipo configura una base nueva siguiendo README.
