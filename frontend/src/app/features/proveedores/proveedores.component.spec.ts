import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { ProveedoresComponent } from "./proveedores.component";
test("Proveedores: carga el módulo suppliers y conserva filtros", async () =>
  verifyRecordsPage(
    ProveedoresComponent,
    "suppliers",
    "src/app/features/proveedores/proveedores.component.ts",
  ));
