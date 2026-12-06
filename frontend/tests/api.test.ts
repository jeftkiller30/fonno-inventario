import "@angular/compiler";
import { Router } from "@angular/router";
import { DOCUMENT } from "@angular/common";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createEnvironmentInjector,
  EnvironmentInjector,
  PendingTasks,
  PLATFORM_ID,
  ɵINJECTOR_SCOPE,
} from "@angular/core";
import { provideHttpClient, withInterceptors } from "@angular/common/http";
import {
  provideHttpClientTesting,
  HttpTestingController,
} from "@angular/common/http/testing";
import { ApiService } from "../src/app/core/services/api.service";
import { AuthService } from "../src/app/core/services/auth.service";
import { jwtInterceptor } from "../src/app/core/interceptors/jwt.interceptor";
const injector = createEnvironmentInjector(
  [
    { provide: Router, useValue: { navigateByUrl: async () => true } },
    { provide: DOCUMENT, useValue: { cookie: "" } },
    { provide: ɵINJECTOR_SCOPE, useValue: "root" },
    { provide: PLATFORM_ID, useValue: "server" },
    { provide: PendingTasks, useValue: { add: () => () => {} } },
    provideHttpClient(withInterceptors([jwtInterceptor])),
    provideHttpClientTesting(),
    ApiService,
    { provide: AuthService, useValue: { token: () => "test-jwt" } },
  ],
  null as unknown as EnvironmentInjector,
);
const api = injector.get(ApiService),
  http = injector.get(HttpTestingController);
test("Servicio HTTP: envía JWT y filtros a la API real, sin campos vacíos", async () => {
  const result = api.get("inventory", {
    page: 2,
    locationId: "store-1",
    search: "",
  });
  const req = http.expectOne("/api/inventory?page=2&locationId=store-1");
  assert.equal(req.request.headers.get("Authorization"), "Bearer test-jwt");
  req.flush({ data: [{ available: 5 }], total: 1 });
  assert.equal((await result).data[0].available, 5);
  http.verify();
});
test("Servicio HTTP: transmite el carrito y propaga conflictos de stock", async () => {
  const body = {
    lines: [{ productId: "p", quantity: 1, unitIds: ["imei"] }],
    originId: "warehouse-1",
    destinationId: "store-1",
  };
  const pending = api.post("transfers", body);
  const check = assert.rejects(pending, (e: any) => e.status === 409);
  const req = http.expectOne("/api/transfers");
  assert.deepEqual(req.request.body, body);
  assert.equal(req.request.method, "POST");
  req.flush(
    { message: "Stock insuficiente" },
    { status: 409, statusText: "Conflict" },
  );
  await check;
  http.verify();
});

test("Eliminar producto usa DELETE y propaga el bloqueo de stock", async () => {
  const pending = api.delete("products/with-stock");
  const blocked = assert.rejects(pending, (e: any) => e.status === 400);
  const req = http.expectOne("/api/products/with-stock");
  assert.equal(req.request.method, "DELETE");
  req.flush(
    { message: "El producto tiene stock" },
    { status: 400, statusText: "Bad Request" },
  );
  await blocked;
  http.verify();
  injector.destroy();
});
