import { test } from "node:test";
import { verifyComponentFiles } from "../../../../tests/helpers/component-contract";
test("src/app/layout/main-layout/main-layout.component.ts: conserva HTML y SCSS externos", () =>
  verifyComponentFiles("src/app/layout/main-layout/main-layout.component.ts"));
