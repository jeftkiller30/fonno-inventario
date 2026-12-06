import { test } from "node:test";
import { verifyComponentFiles } from "../../../../tests/helpers/component-contract";
test("src/app/layout/header/header.component.ts: conserva HTML y SCSS externos", () =>
  verifyComponentFiles("src/app/layout/header/header.component.ts"));
