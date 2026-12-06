import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { TransferenciasComponent } from "./transferencias.component";
test("Transferencias: carga el módulo transfers y conserva filtros", async () =>
  verifyRecordsPage(
    TransferenciasComponent,
    "transfers",
    "src/app/features/transferencias/transferencias.component.ts",
  ));
