import "@angular/compiler";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { Injector, runInInjectionContext } from "@angular/core";
import { FormBuilder } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { of } from "rxjs";
import { ApiService } from "../../src/app/core/services/api.service";
import { AuthService } from "../../src/app/core/services/auth.service";
import { UiService } from "../../src/app/core/services/ui.service";
import { ResourcesService } from "../../src/app/core/services/resources.service";
import type { RecordsPage } from "../../src/app/shared/pages/records-page";
export function verifyComponentFiles(file: string) {
  const full = resolve(file),
    source = readFileSync(full, "utf8");
  assert.ok(
    !/\btemplate\s*:/.test(source),
    "El HTML debe estar en un archivo externo.",
  );
  assert.ok(
    !/\bstyles\s*:/.test(source),
    "Los estilos deben estar en un archivo externo.",
  );
  for (const property of ["templateUrl", "styleUrl"]) {
    const match = source.match(
      new RegExp(property + "\\s*:\\s*[\"']([^\"']+)[\"']"),
    );
    assert.ok(match, property + " requerido");
    assert.ok(
      existsSync(resolve(dirname(full), match[1])),
      property + " apunta a un archivo existente",
    );
  }
  assert.ok(
    !readFileSync(full.replace(/\.ts$/, ".html"), "utf8").includes(
      " works!</p>",
    ),
    "Reemplazar el contenido inicial de Angular CLI.",
  );
}
export async function verifyRecordsPage(
  type: new () => RecordsPage,
  module: string,
  file: string,
) {
  verifyComponentFiles(file);
  const calls: { module: string; query: any }[] = [];
  const injector = Injector.create({
    providers: [
      {
        provide: ApiService,
        useValue: {
          get: async () => ({ locations: [], categories: [], brands: [] }),
        },
      },
      {
        provide: AuthService,
        useValue: { can: () => true, user: () => ({ role: "GENERAL" }) },
      },
      {
        provide: UiService,
        useValue: {
          notify: () => {},
          fail: (error: unknown) => {
            throw error;
          },
        },
      },
      {
        provide: ResourcesService,
        useValue: {
          for: (key: string) => ({
            list: async (query: any) => {
              calls.push({ module: key, query });
              return { data: [{ id: "fixture-" + key }], total: 1 };
            },
          }),
        },
      },
      {
        provide: ActivatedRoute,
        useValue: {
          data: of({ module }),
          queryParams: of({ search: "Samsung" }),
        },
      },
      { provide: FormBuilder, useValue: new FormBuilder() },
      { provide: Router, useValue: { navigate: async () => true } },
    ],
  });
  const page = runInInjectionContext(injector, () => new type());
  try {
    assert.equal(page.module, module);
    page.ngOnInit();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(page.rows[0].id, "fixture-" + module);
    assert.equal(page.search, "Samsung");
    assert.ok(calls.every((c) => c.module === module));
    page.page = 3;
    page.filter();
    assert.equal(page.page, 1);
    await new Promise((resolve) => setImmediate(resolve));
  } finally {
    page.ngOnDestroy();
    injector.destroy();
  }
}
