import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { CategoriasComponent } from "./categorias.component";
test("Categorias: carga el módulo categories y conserva filtros", async () =>
  verifyRecordsPage(
    CategoriasComponent,
    "categories",
    "src/app/features/categorias/categorias.component.ts",
  ));
