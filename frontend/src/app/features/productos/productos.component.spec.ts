import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { ProductosComponent } from "./productos.component";
test("Productos: carga el módulo products y conserva filtros", async () =>
  verifyRecordsPage(
    ProductosComponent,
    "products",
    "src/app/features/productos/productos.component.ts",
  ));
