import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { AlmacenCentralComponent } from "./almacen-central.component";
test("AlmacenCentral: carga el módulo warehouses y conserva filtros", async () =>
  verifyRecordsPage(
    AlmacenCentralComponent,
    "warehouses",
    "src/app/features/almacen-central/almacen-central.component.ts",
  ));
