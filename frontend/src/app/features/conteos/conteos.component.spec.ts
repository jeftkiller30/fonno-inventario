import { test } from "node:test";

import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";

import { ConteosComponent } from "./conteos.component";

test("Conteos: carga su módulo", () =>
  verifyRecordsPage(
    ConteosComponent,
    "stock-counts",
    "src/app/features/conteos/conteos.component.ts",
  ));
