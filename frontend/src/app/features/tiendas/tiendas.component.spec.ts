import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { TiendasComponent } from "./tiendas.component";
test("Tiendas: carga el módulo stores y conserva filtros", async () =>
  verifyRecordsPage(
    TiendasComponent,
    "stores",
    "src/app/features/tiendas/tiendas.component.ts",
  ));
