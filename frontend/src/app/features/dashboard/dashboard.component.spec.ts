import { test } from "node:test";
import { verifyComponentFiles } from "../../../../tests/helpers/component-contract";
test("src/app/features/dashboard/dashboard.component.ts: conserva HTML y SCSS externos", () =>
  verifyComponentFiles("src/app/features/dashboard/dashboard.component.ts"));
