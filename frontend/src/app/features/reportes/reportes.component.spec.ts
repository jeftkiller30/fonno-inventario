import { test } from "node:test";
import { verifyComponentFiles } from "../../../../tests/helpers/component-contract";
test("src/app/features/reportes/reportes.component.ts: conserva HTML y SCSS externos", () =>
  verifyComponentFiles("src/app/features/reportes/reportes.component.ts"));
