import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { NotificacionesComponent } from "./notificaciones.component";
test("Notificaciones: carga el módulo notifications y conserva filtros", async () =>
  verifyRecordsPage(
    NotificacionesComponent,
    "notifications",
    "src/app/features/notificaciones/notificaciones.component.ts",
  ));
