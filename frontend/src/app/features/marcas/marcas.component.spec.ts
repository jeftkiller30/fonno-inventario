import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { MarcasComponent } from "./marcas.component";
test("Marcas: carga el módulo brands y conserva filtros", async () =>
  verifyRecordsPage(
    MarcasComponent,
    "brands",
    "src/app/features/marcas/marcas.component.ts",
  ));
