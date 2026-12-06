import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { AuditoriaComponent } from "./auditoria.component";
test("Auditoria: carga el módulo audit y conserva filtros", async () =>
  verifyRecordsPage(
    AuditoriaComponent,
    "audit",
    "src/app/features/auditoria/auditoria.component.ts",
  ));
