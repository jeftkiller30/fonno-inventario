import "@angular/compiler";
import assert from "node:assert/strict";
import { test } from "node:test";
import { HttpErrorResponse } from "@angular/common/http";
import { Injector, runInInjectionContext } from "@angular/core";
import { FormBuilder } from "@angular/forms";
import { Router } from "@angular/router";
import { verifyComponentFiles } from "../../../../tests/helpers/component-contract";
import { ApiService } from "../../core/services/api.service";
import { AuthService } from "../../core/services/auth.service";
import { LoginComponent } from "./login.component";
test("src/app/features/login/login.component.ts: conserva HTML y SCSS externos", () =>
  verifyComponentFiles("src/app/features/login/login.component.ts"));

test("Inicio de sesión espera un fallo temporal y autentica una sola vez", async () => {
  let healthChecks = 0;
  let attempts = 0;
  const routes: string[] = [];
  const injector = Injector.create({
    providers: [
      { provide: FormBuilder, useValue: new FormBuilder() },
      {
        provide: Router,
        useValue: { navigateByUrl: async (url: string) => routes.push(url) },
      },
      {
        provide: AuthService,
        useValue: {
          login: async () => {
            attempts++;
          },
        },
      },
      {
        provide: ApiService,
        useValue: {
          get: async (path: string) => {
            assert.equal(path, "health");
            if (++healthChecks === 1)
              throw new HttpErrorResponse({ status: 500 });
          },
        },
      },
    ],
  });
  try {
    const page = runInInjectionContext(injector, () => new LoginComponent());
    page.form.patchValue({ username: "test", password: "prueba" });
    await Promise.all([page.submit(), page.submit()]);
    assert.equal(healthChecks, 2);
    assert.equal(attempts, 1);
    assert.deepEqual(routes, ["/dashboard"]);
    assert.equal(page.error, "");
  } finally {
    injector.destroy();
  }
});
