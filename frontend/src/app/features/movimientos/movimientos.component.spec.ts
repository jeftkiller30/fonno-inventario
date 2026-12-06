import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { MovimientosComponent } from "./movimientos.component";
test("Movimientos: carga el módulo movements y conserva filtros", async () =>
  verifyRecordsPage(
    MovimientosComponent,
    "movements",
    "src/app/features/movimientos/movimientos.component.ts",
  ));
