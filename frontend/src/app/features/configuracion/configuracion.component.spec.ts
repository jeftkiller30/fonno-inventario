import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { ConfiguracionComponent } from "./configuracion.component";
test("Configuracion: carga el módulo settings y conserva filtros", async () =>
  verifyRecordsPage(
    ConfiguracionComponent,
    "settings",
    "src/app/features/configuracion/configuracion.component.ts",
  ));
