import { test } from "node:test";
import { verifyComponentFiles } from "../../../../../tests/helpers/component-contract";
test("src/app/shared/components/dialogos-registro/dialogos-registro.component.ts: conserva HTML y SCSS externos", () =>
  verifyComponentFiles(
    "src/app/shared/components/dialogos-registro/dialogos-registro.component.ts",
  ));
