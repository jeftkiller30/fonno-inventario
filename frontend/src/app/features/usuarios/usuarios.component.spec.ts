import "@angular/compiler";
import { test } from "node:test";
import { verifyRecordsPage } from "../../../../tests/helpers/component-contract";
import { UsuariosComponent } from "./usuarios.component";
test("Usuarios: carga el módulo users y conserva filtros", async () =>
  verifyRecordsPage(
    UsuariosComponent,
    "users",
    "src/app/features/usuarios/usuarios.component.ts",
  ));
