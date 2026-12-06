# FONNO Inventario

Sistema web de inventario para **FONNO Importaciones S.A.C.**, Huamanga, Ayacucho, Perú. Aplicación Angular conectada a una API Express y a PostgreSQL real. Los datos del dashboard se calculan desde la base de datos.

Consulta el [alcance del sistema de inventario](docs/INVENTARIO-SIN-VENTAS.md).

## Inicio rápido en este equipo

Desde la carpeta `fonno-inventario`:

```powershell
npm run start:local
```

Abrir **http://localhost:4200**. API: **http://localhost:3000/api**.

Para compartir el sistema con usuarios que ya tienen cuenta, ejecuta
`node scripts/compartir-demo.mjs` desde la raíz y copia el enlace de invitación
que aparece en la terminal. Cada persona inicia sesión y usa los permisos de
su rol. Usa `--solo-lectura` para una demostración sin edición.

Este comando compila el backend, inicia PostgreSQL local cuando hace falta, aplica migraciones pendientes, carga datos de ejemplo únicamente si la base está vacía y ejecuta la API y Angular. Mantén la terminal abierta. Ctrl+C detiene los procesos iniciados por el comando. Si ya hay otra instancia de la aplicación en los puertos 3000 o 4200, detén esa instancia antes de ejecutar el comando.

La instalación preparada utiliza PostgreSQL local en `127.0.0.1:54329`, con datos persistidos en `backend/.postgres`. Las claves de PostgreSQL y JWT se generaron aleatoriamente y están en `backend/.env`, excluido de Git y del ZIP de código.

### Usuarios y permisos

El administrador general gestiona usuarios, roles, configuración y auditoría, y consulta todas las ubicaciones.
Cada encargado entra con una cuenta individual asignada a una tienda. Puede consultar catálogo e inventario, gestionar sus transferencias y registrar salidas de stock en su ubicación.
El administrador puede asignar o restablecer contraseñas desde **Usuarios**. Cada persona puede cambiar la suya desde **Mi perfil**.

Las cuentas que crea el seed son para desarrollo. Su contraseña inicial se configura en `SEED_PASSWORD` y debe sustituirse por credenciales individuales antes de habilitar el acceso operativo.

## Instalación desde una copia nueva

Requisitos: Node.js 22.12 o superior compatible con Angular 20 (probado con Node 24.14.1), npm y acceso a Internet durante la instalación. PostgreSQL 16 o superior, o la instancia local incluida como dependencia de desarrollo. No se usa SQLite, Docker ni localStorage para almacenar inventario.

```powershell
npm run configure
npm run install:all
npm --prefix backend run db:generate
npm run start:local
```

`configure` crea `backend/.env` con credenciales aleatorias para PostgreSQL y JWT; conserva un `.env` existente. Para usar PostgreSQL ya instalado, configura `DATABASE_URL` en ese archivo. El servidor de base debe estar iniciado y el usuario debe poder aplicar migraciones. Usa una base dedicada llamada `fonno_inventory`.

## Ejecución por separado

### PostgreSQL local opcional

En una primera terminal:

```powershell
cd backend
npm run db:start
```

Este comando usa binarios reales de PostgreSQL e inicia únicamente la instancia local del proyecto. No modifica servicios de Windows. Si usas un servidor PostgreSQL existente, inicia ese servidor en su lugar.

### Backend

En otra terminal:

```powershell
cd backend
npm install
npx prisma generate
npm run build
npm run db:migrate
npx prisma db seed
npm run dev
```

Con PostgreSQL activo, `npm run dev` aplica las migraciones pendientes, compila TypeScript, observa sus cambios y reinicia la API compilada. `npm start` ejecuta directamente el backend compilado. Para modificar el esquema durante desarrollo puedes usar `npx prisma migrate dev --name nombre_del_cambio` con permisos para crear la base temporal de Prisma.

La actualización que elimina las tablas comerciales retiradas guarda sus registros existentes en `backups/tablas-comerciales-retiradas/`. El Kardex conserva los vínculos históricos entre los movimientos y las unidades.

### Frontend

```powershell
cd frontend
npm install
npm start
```

Equivale a Angular CLI `ng serve`, sin requerir instalación global. El proxy de desarrollo envía `/api` a `http://127.0.0.1:3000`.

## Configuración

`backend/.env.example` documenta las variables:

- `DATABASE_URL`: conexión PostgreSQL. El puerto local preparado es 54329; una instalación propia puede usar 5432.
- `JWT_SECRET`: clave aleatoria de al menos 32 caracteres.
- `JWT_EXPIRES_IN`: duración de la sesión, por ejemplo `8h`; máximo 30 días. Las sesiones se revocan en la base al cerrar sesión, cambiar contraseña o editar el usuario.
- `PORT`: puerto de la API, 3000 por defecto.
- `FRONTEND_URL`: origen permitido para CORS.
- `SEED_PASSWORD`: contraseña inicial de las cuentas de desarrollo, mínimo 12 caracteres.

No vuelvas a ejecutar el seed para restaurar configuraciones de producción: el seed asegura los permisos de ejemplo y añade permisos predeterminados que se hayan quitado. No elimina registros ni cambia contraseñas de usuarios existentes.

## Flujos de trabajo

1. **Catálogo e ingreso:** registra celulares por IMEI y accesorios por cantidad. La importación masiva usa la plantilla de Productos.
2. **Transferencias:** selecciona origen, destino y unidades. Envía el documento y confirma la recepción desde la cuenta del destino. Si se rechaza un envío, las unidades vuelven al origen.
3. **Salidas de stock:** registra en el inventario una salida por venta externa. Identifica el celular por IMEI o indica la cantidad del accesorio.
4. **Reposiciones y conteos:** solicita reposiciones desde la tienda y realiza conteos según los permisos asignados.
5. **Reportes:** consulta y exporta a Excel o PDF. El servidor aplica el alcance de ubicación también al generar los archivos.

Los IMEI del seed son ficticios y se usan para pruebas.

## Arquitectura y estructura

```text
fonno-inventario/
  backend/
    prisma/schema.prisma
    prisma/migrations/
    prisma/seed.ts
    src/config/          # Prisma y transacciones serializables
    src/middlewares/     # JWT, sesiones y autorización
    src/routes/          # API, autenticación y reportes
    src/services/        # Negocio, catálogos, inventario y auditoría
    src/validators/      # Validaciones Zod
    src/types/
    src/utils/
    tests/               # Integración PostgreSQL
    scripts/             # Inicio local y observación de cambios
  frontend/
    src/app/core/        # API, servicios por módulo, guards, interceptor
    src/app/layout/      # Sidebar y header
    src/app/shared/      # Formularios, operaciones, estados, gráficos y diálogo
    src/app/features/    # Login, dashboard, módulos, perfil y reportes
    tests/               # Rutas, componentes, carrito y servicio HTTP Angular
  docs/
  scripts/
```

Angular standalone, Router, Reactive Forms, HttpClient, SCSS, Chart.js e iconos Lucide. Express, TypeScript, bcrypt, JWT, Helmet, CORS, rate limiting y Zod. PostgreSQL con Prisma, llaves foráneas, restricciones UNIQUE/CHECK e índices.

`Location` unifica el alcance de inventario de `Store` y `Warehouse`. `Inventory` guarda disponible y reservado. `ProductUnit` identifica el IMEI. `SaleUnit` conserva los IMEI históricos de cada venta incluso después de devoluciones o reventas. Los movimientos, documentos y auditoría se registran en la misma transacción serializable, con reintentos de conflictos de concurrencia.

La guía [Estructura del frontend](docs/ESTRUCTURA-FRONTEND.md) indica dónde editar cada pantalla. Por ejemplo, la vista del dashboard está en `frontend/src/app/features/dashboard/dashboard.component.html`; su lógica y sus estilos están en los archivos `.ts` y `.scss` de esa misma carpeta.

## Pruebas y compilación

```powershell
npm --prefix backend test
npm --prefix backend run lint
npm --prefix frontend test
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm run build
```

El test backend crea una base **desechable** `fonno_test_<timestamp>`, migra, carga datos, prueba la API y elimina esa base al terminar. Necesita PostgreSQL en ejecución y permisos de creación de bases. No prueba sobre las ventas del usuario. Las pruebas frontend usan HttpClient y el backend de pruebas de Angular, además de validar cantidades, IMEI y cálculos del carrito.

Consulta `docs/VALIDACION.md` para los resultados y `docs/API.md` para los endpoints.

## Alcance de la entrega

Entrega local ejecutable con frontend, API y PostgreSQL. Los listados paginan, los selectores de operaciones cargan hasta 1000 opciones y los reportes exportan hasta 10 000 registros; baja rotación requiere un rango con hasta 1000 ventas. Para catálogos mayores, utiliza búsquedas en los listados y amplía los selectores a búsqueda remota.

Las imágenes y el logo se configuran mediante URL. La recuperación de contraseña es básica y no envía correos automáticamente. El sistema registra el método de pago, pero no procesa cobros mediante una pasarela bancaria. No se ha publicado en Internet ni conectado a servicios externos de correo, pagos o facturación electrónica.

En el entorno restringido donde se construyó, Angular necesitó un alias temporal de ruta y `--prebundle=false`; se documenta en `docs/VALIDACION.md`. No es un requisito de una instalación normal de Windows.
