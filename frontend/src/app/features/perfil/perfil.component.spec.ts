import { test } from "node:test";
import { verifyComponentFiles } from "../../../../tests/helpers/component-contract";
test("src/app/features/perfil/perfil.component.ts: conserva HTML y SCSS externos", () =>
  verifyComponentFiles("src/app/features/perfil/perfil.component.ts"));
