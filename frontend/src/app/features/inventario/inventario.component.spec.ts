import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { InventarioComponent } from "./inventario.component";
test("Inventario: carga el módulo inventory y conserva filtros", async () =>
  verifyRecordsPage(
    InventarioComponent,
    "inventory",
    "src/app/features/inventario/inventario.component.ts",
  ));
