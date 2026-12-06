import "@angular/compiler";
import { Injector, runInInjectionContext } from "@angular/core";
import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiService } from "../../core/services/api.service";
import { AuthService } from "../../core/services/auth.service";
import { SalidasStockComponent } from "./salidas-stock.component";

test("Salidas de stock solo confirma el IMEI de una consulta vigente y evita un doble envío", async () => {
  const unit = {
    id: "phone-1",
    imei: "111222333444555",
    imei2: "111222333444556",
    product: { id: "model-1", name: "Celular", color: "Negro" },
  };
  let resolveLookup!: (result: typeof unit) => void;
  const delayedLookup = new Promise<typeof unit>((resolve) => { resolveLookup = resolve; });
  const requests: unknown[] = [];
  let lookups = 0;
  const api = {
    get: async (path: string) => {
      if (path === "stock-outs/lookup") return ++lookups === 1 ? delayedLookup : unit;
      if (path === "lookups") return {
        locations: [
          { id: "store-1", name: "Sucursal", kind: "STORE" },
          { id: "warehouse-1", name: "Almacén", kind: "WAREHOUSE" },
        ],
      };
      return { data: [], total: 0, page: 1 };
    },
    post: async (path: string, body: unknown) => {
      requests.push({ path, body });
      return { number: "SS-001", balance: 3 };
    },
  };
  const injector = Injector.create({
    providers: [
      { provide: ApiService, useValue: api },
      { provide: AuthService, useValue: {
        user: () => ({ role: "SELLER", locationId: "store-1" }),
        can: (permission: string) => permission === "stock-outs:write",
      } },
    ],
  });
  const page = runInInjectionContext(injector, () => new SalidasStockComponent());
  await page.loadLocations();
  assert.equal(page.locationId, "store-1");
  assert.equal(page.locations.length, 1);

  page.changeImei("1112223334445556");
  assert.equal(page.imeiInvalid, true);
  assert.equal(page.canLookup, false);
  page.changeImei("111222-333444 555");
  assert.equal(page.imei, unit.imei);
  await page.searchPhone();
  assert.equal(lookups, 0);
  const staleLookup = page.lookup();
  page.changePhoneQuery("Galaxy");
  assert.equal(page.imei, "");
  resolveLookup(unit);
  await staleLookup;
  await page.confirm();
  assert.equal(requests.length, 0);

  page.changeImei(unit.imei2);
  assert.equal(page.phoneQuery, "");
  await page.lookup();
  assert.equal(requests.length, 0);
  page.externalReference = " B001-07 ";
  await Promise.all([page.confirm(), page.confirm()]);
  assert.deepEqual(requests, [{ path: "stock-outs", body: {
    locationId: "store-1", imei: unit.imei2, unitId: unit.id, externalReference: "B001-07",
  } }]);
  assert.equal(page.preview, null);
  assert.equal(page.imei, "");
  assert.match(page.success, /SS-001/);
});

test("El autocompletado elige el modelo y exige seleccionar un IMEI disponible antes de confirmar", async () => {
  const row = (id: string, name: string, available: number, serialized = true) => ({
    available, product: { id, code: id, name, model: "Galaxy A07", color: "Negro", ram: "4 GB", storage: "64 GB", serialized },
  });
  const first = { id: "unit-1", imei: "111222333444555", imei2: null };
  const second = { id: "unit-2", imei: "111222333444556", imei2: "111222333444557" };
  const unitQueries: unknown[] = [];
  const requests: unknown[] = [];
  const api = {
    get: async (path: string, params: unknown) => {
      if (path === "lookups") return { locations: [{ id: "store-1", name: "Sucursal", kind: "STORE" }] };
      if (path === "inventory") return { data: [
        row("A07-4G", "Samsung Galaxy A07 4G", 2),
        row("A07-5G", "Samsung Galaxy A07 5G", 1),
        row("A07-EMPTY", "Samsung Galaxy A07 sin stock", 0),
        row("A07-CASE", "Funda Galaxy A07", 2, false),
      ], total: 4 };
      if (path === "stock-outs/units") {
        unitQueries.push(params);
        return { data: [first, second], total: 2, page: 1 };
      }
      return { data: [], total: 0, page: 1 };
    },
    post: async (_path: string, body: unknown) => {
      requests.push(body);
      return { number: "SS-003", balance: 1 };
    },
  };
  const injector = Injector.create({ providers: [
    { provide: ApiService, useValue: api },
    { provide: AuthService, useValue: { user: () => ({ role: "GENERAL" }), can: () => true } },
  ] });
  const page = runInInjectionContext(injector, () => new SalidasStockComponent());
  await page.loadLocations();
  await page.loadProductStock();
  page.changePhoneQuery("A");
  assert.equal(page.visiblePhoneModels.length, 2);
  page.changePhoneQuery("A07 Samsung");
  assert.deepEqual(page.visiblePhoneModels.map(row => row.product.id), ["A07-4G", "A07-5G"]);
  assert.equal(page.canSearchPhone, false);
  page.navigatePhoneSuggestions({ key: "ArrowDown", preventDefault() {} } as KeyboardEvent);
  assert.equal(page.activePhoneSuggestionId, "phone-option-A07-4G");
  await page.searchPhone();
  assert.deepEqual(unitQueries, [{ locationId: "store-1", productId: "A07-4G", page: 1, limit: 12 }]);
  assert.equal(page.canConfirm, false);
  assert.equal(page.phoneUnits.length, 2);

  page.selectPhoneUnit(second);
  assert.equal(page.canConfirm, true);
  page.changePhoneQuery("A07 5g");
  assert.equal(page.canConfirm, false);
  await page.searchPhone();
  page.selectPhoneUnit(first);
  await page.confirm();
  assert.deepEqual(requests, [{ locationId: "store-1", unitId: first.id, imei: first.imei, externalReference: undefined }]);
});

test("Salidas por cantidad descarta el stock anterior y solo confirma cantidades enteras disponibles", async () => {
  const inventoryRow = (id: string, available: number, serialized = false) => ({
    available,
    product: { id, code: id, name: id === "CASE-01" ? "Protector rígido" : id, model: "", color: "", serialized },
  });
  type InventoryPage = { data: ReturnType<typeof inventoryRow>[]; total: number };
  let resolveFirstLocation!: (result: InventoryPage) => void;
  const firstLocation = new Promise<InventoryPage>(resolve => { resolveFirstLocation = resolve; });
  const requests: unknown[] = [];
  let available = 4;
  const api = {
    get: async (path: string, params: { locationId?: string } = {}) => {
      if (path === "lookups") return { locations: [
        { id: "store-1", name: "Sucursal", kind: "STORE" },
        { id: "warehouse-1", name: "Almacén", kind: "WAREHOUSE" },
      ] };
      if (path === "inventory") {
        if (params.locationId === "store-1") return firstLocation;
        return { data: [
          inventoryRow("CASE-01", available),
          inventoryRow("EMPTY", 0),
          inventoryRow("PHONE", 5, true),
        ], total: 3 };
      }
      return { data: [], total: 0, page: 1 };
    },
    post: async (path: string, body: { quantity: number }) => {
      requests.push({ path, body });
      available -= body.quantity;
      return { number: "SS-002", balance: available };
    },
  };
  const injector = Injector.create({
    providers: [
      { provide: ApiService, useValue: api },
      { provide: AuthService, useValue: {
        user: () => ({ role: "GENERAL" }),
        can: (permission: string) => permission === "stock-outs:write",
      } },
    ],
  });
  const page = runInInjectionContext(injector, () => new SalidasStockComponent());
  await page.loadLocations();
  await page.changeMode("accessory");
  const staleStock = page.changeLocation("store-1");
  await page.changeLocation("warehouse-1");
  resolveFirstLocation({ data: [inventoryRow("OTHER-LOCATION", 2)], total: 1 });
  await staleStock;
  assert.deepEqual(page.accessories.map(row => row.product.id), ["CASE-01"]);

  page.changeAccessoryQuery("rigido case01");
  assert.deepEqual(page.visibleAccessories.map(row => row.product.id), ["CASE-01"]);
  page.searchAccessory();
  assert.equal(page.accessoryId, "CASE-01");
  page.changeAccessoryQuery("no coincide");
  assert.equal(page.accessoryId, "");
  assert.equal(page.filteredAccessories.length, 0);
  page.changeAccessoryQuery("protector");
  page.searchAccessory();
  for (const invalid of [null, 0, 1.5, 5]) {
    page.quantity = invalid;
    await page.confirm();
  }
  assert.equal(requests.length, 0);

  page.quantity = 2;
  page.externalReference = " B002-02 ";
  await page.confirm();
  assert.deepEqual(requests, [{ path: "stock-outs", body: {
    locationId: "warehouse-1", productId: "CASE-01", quantity: 2, externalReference: "B002-02",
  } }]);
  assert.equal(page.accessoryId, "");
  assert.equal(page.accessories[0]?.available, 2);
  assert.match(page.success, /SS-002/);
});
