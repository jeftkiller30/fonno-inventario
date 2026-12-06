import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { RolesComponent } from "./roles.component";
test("Roles: carga el módulo roles y conserva filtros", async () =>
  verifyRecordsPage(
    RolesComponent,
    "roles",
    "src/app/features/roles/roles.component.ts",
  ));
