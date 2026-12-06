# Organización del frontend

Cada pantalla tiene un componente Angular standalone propio, generado con Angular CLI, con lógica, vista, estilos y pruebas en archivos separados.

## Ubicación de las pantallas

Desde la raíz del proyecto, abre `frontend/src/app/features/`.

Ejemplo del dashboard:

```text
frontend/src/app/features/dashboard/
  dashboard.component.ts        # Lógica y consulta de datos
  dashboard.component.html      # Vista del dashboard
  dashboard.component.scss      # Estilos de esta pantalla
  dashboard.component.spec.ts   # Prueba del componente
```

Todas las pantallas siguen ese mismo patrón:

- `almacen-central/`
- `auditoria/`
- `categorias/`
- `clientes/`
- `compras/`
- `configuracion/`
- `dashboard/`
- `devoluciones/`
- `garantias/`
- `inventario/`
- `login/`
- `marcas/`
- `movimientos/`
- `notificaciones/`
- `pagos/`
- `perfil/`
- `productos/`
- `proveedores/`
- `reportes/`
- `reservas/`
- `roles/`
- `tiendas/`
- `transferencias/`
- `unidades-imei/`
- `usuarios/`
- `ventas/`

## Elementos compartidos

- `src/app/layout/main-layout/`: estructura general de la aplicación.
- `src/app/layout/sidebar/`: menú lateral.
- `src/app/layout/header/`: cabecera, búsqueda y menú del usuario.
- `src/app/shared/components/`: editor, operaciones, diálogos, iconos, estados y gráficos reutilizables.
- `src/app/shared/pages/records-page.ts`: comportamiento común de carga, filtros, paginación y acciones de registros. Cada pantalla mantiene su propia vista y componente.
- `src/app/core/services/`: autenticación, HTTP y servicios de los módulos.
- `src/app/core/models/`: modelos, carrito y configuración de campos de los módulos.
- `src/app/core/guards/`: protección de rutas por sesión y permisos.
- `src/app/core/interceptors/`: envío del token JWT.
- `src/app/routes.ts`: rutas y carga diferida de cada pantalla. Las direcciones existentes se conservan.
- `src/styles/_shared.scss`: tema, tablas, botones y controles comunes.

## Crear otra pantalla

Desde la carpeta `frontend`:

```powershell
npx ng generate component features/nombre
```

Los valores de Angular CLI en `angular.json` generan componentes standalone con sufijo `.component`, plantilla HTML externa y SCSS externo. Después conecta la pantalla en `src/app/routes.ts` y, si corresponde, en el menú del layout.

## Validación

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

Las pruebas actuales usan Node Test Runner y Angular; `npm test` recoge los archivos `.spec.ts` del proyecto y las pruebas de `tests/`. Las pruebas que genere Angular CLI en el futuro deben adaptarse a este ejecutor antes de incorporarlas. Las 49 pruebas actuales verifican los archivos externos, las rutas, la carga y los filtros de los módulos, el carrito y el cliente HTTP. La compilación Angular valida las plantillas.

## Pantallas de las historias de usuario

Se añadieron `features/reposiciones`, `features/conteos`, `features/autorizaciones` y `features/comprobantes`, cada una con sus archivos `.component.ts`, `.component.html`, `.component.scss` y `.component.spec.ts`.
