import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { UnidadesImeiComponent } from "./unidades-imei.component";
test("UnidadesImei: carga el módulo product-units y conserva filtros", async () =>
  verifyRecordsPage(
    UnidadesImeiComponent,
    "product-units",
    "src/app/features/unidades-imei/unidades-imei.component.ts",
  ));
