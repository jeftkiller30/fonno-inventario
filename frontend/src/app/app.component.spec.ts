import { test } from "node:test";
import { verifyComponentFiles } from "../../tests/helpers/component-contract";
test("AppComponent: HTML y estilos independientes", () =>
  verifyComponentFiles("src/app/app.component.ts"));
