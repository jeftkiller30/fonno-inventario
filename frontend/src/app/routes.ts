import { Routes } from "@angular/router";

import { authGuard } from "./core/guards/auth.guard";

import { roleGuard } from "./core/guards/role.guard";

import { MainLayoutComponent } from "./layout/main-layout/main-layout.component";

export const routes: Routes = [
  {
    path: "login",

    loadComponent: () =>
      import("./features/login/login.component").then((m) => m.LoginComponent),
  },

  {
    path: "",

    component: MainLayoutComponent,

    canActivate: [authGuard],

    canActivateChild: [authGuard, roleGuard],

    children: [
      {
        path: "replenishments",
        loadComponent: () =>
          import("./features/reposiciones/reposiciones.component").then(
            (m) => m.ReposicionesComponent,
          ),
        data: { module: "replenishments", permission: "replenishments:read" },
      },

      {
        path: "stock-counts",
        loadComponent: () =>
          import("./features/conteos/conteos.component").then(
            (m) => m.ConteosComponent,
          ),
        data: { module: "stock-counts", permission: "stock-counts:read" },
      },

      {
        path: "dashboard",

        loadComponent: () =>
          import("./features/dashboard/dashboard.component").then(
            (m) => m.DashboardComponent,
          ),

        data: { permission: "dashboard:read" },
      },

      {
        path: "profile",

        loadComponent: () =>
          import("./features/perfil/perfil.component").then(
            (m) => m.PerfilComponent,
          ),
      },

      {
        path: "reports",

        loadComponent: () =>
          import("./features/reportes/reportes.component").then(
            (m) => m.ReportesComponent,
          ),

        data: { permission: "reports:read" },
      },

      {
        path: "products",

        loadComponent: () =>
          import("./features/productos/productos.component").then(
            (m) => m.ProductosComponent,
          ),

        data: { module: "products", permission: "products:read" },
      },

      {
        path: "categories",

        loadComponent: () =>
          import("./features/categorias/categorias.component").then(
            (m) => m.CategoriasComponent,
          ),

        data: { module: "categories", permission: "categories:read" },
      },

      {
        path: "brands",

        loadComponent: () =>
          import("./features/marcas/marcas.component").then(
            (m) => m.MarcasComponent,
          ),

        data: { module: "brands", permission: "brands:read" },
      },

      {
        path: "inventory",

        loadComponent: () =>
          import("./features/inventario/inventario.component").then(
            (m) => m.InventarioComponent,
          ),

        data: { module: "inventory", permission: "inventory:read" },
      },

      {
        path: "stock-outs",
        loadComponent: () =>
          import("./features/salidas-stock/salidas-stock.component").then(
            (m) => m.SalidasStockComponent,
          ),
        data: { module: "stock-outs", permission: "inventory:read" },
      },

      {
        path: "product-units",

        loadComponent: () =>
          import("./features/unidades-imei/unidades-imei.component").then(
            (m) => m.UnidadesImeiComponent,
          ),

        data: { module: "product-units", permission: "product-units:read" },
      },

      {
        path: "movements",

        loadComponent: () =>
          import("./features/movimientos/movimientos.component").then(
            (m) => m.MovimientosComponent,
          ),

        data: { module: "movements", permission: "inventory:read" },
      },

      {
        path: "warehouses",

        loadComponent: () =>
          import("./features/almacen-central/almacen-central.component").then(
            (m) => m.AlmacenCentralComponent,
          ),

        data: { module: "warehouses", permission: "warehouses:read" },
      },

      {
        path: "stores",

        loadComponent: () =>
          import("./features/tiendas/tiendas.component").then(
            (m) => m.TiendasComponent,
          ),

        data: { module: "stores", permission: "stores:read" },
      },

      {
        path: "suppliers",

        loadComponent: () =>
          import("./features/proveedores/proveedores.component").then(
            (m) => m.ProveedoresComponent,
          ),

        data: { module: "suppliers", permission: "suppliers:read" },
      },

      {
        path: "transfers",

        loadComponent: () =>
          import("./features/transferencias/transferencias.component").then(
            (m) => m.TransferenciasComponent,
          ),

        data: { module: "transfers", permission: "transfers:read" },
      },

      {
        path: "users",

        loadComponent: () =>
          import("./features/usuarios/usuarios.component").then(
            (m) => m.UsuariosComponent,
          ),

        data: { module: "users", permission: "users:read" },
      },

      {
        path: "roles",

        loadComponent: () =>
          import("./features/roles/roles.component").then(
            (m) => m.RolesComponent,
          ),

        data: { module: "roles", permission: "roles:read" },
      },

      {
        path: "audit",

        loadComponent: () =>
          import("./features/auditoria/auditoria.component").then(
            (m) => m.AuditoriaComponent,
          ),

        data: { module: "audit", permission: "audit:read" },
      },

      {
        path: "notifications",

        loadComponent: () =>
          import("./features/notificaciones/notificaciones.component").then(
            (m) => m.NotificacionesComponent,
          ),

        data: { module: "notifications", permission: "notifications:read" },
      },

      {
        path: "settings",

        loadComponent: () =>
          import("./features/configuracion/configuracion.component").then(
            (m) => m.ConfiguracionComponent,
          ),

        data: { module: "settings", permission: "settings:read" },
      },

      { path: "", pathMatch: "full", redirectTo: "dashboard" },
    ],
  },

  { path: "**", redirectTo: "dashboard" },
];
