import { test } from "node:test";

import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";

import { ReposicionesComponent } from "./reposiciones.component";

test("Reposiciones: carga su módulo", () =>
  verifyRecordsPage(
    ReposicionesComponent,
    "replenishments",
    "src/app/features/reposiciones/reposiciones.component.ts",
  ));
