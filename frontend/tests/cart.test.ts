import { test } from "node:test";
import assert from "node:assert/strict";
import {
  subtotal,
  validateLine,
  type CartLine,
} from "../src/app/core/models/cart";
const line: CartLine = {
  productId: "1",
  name: "Celular",
  quantity: 2,
  price: 899.99,
  unitIds: ["imei1", "imei2"],
  serialized: true,
};
test("calcula importes a céntimos", () =>
  assert.equal(subtotal([line]), 1799.98));
test("impide cantidades fraccionarias y falta de IMEI", () => {
  assert.ok(validateLine({ ...line, quantity: 1.5 }));
  assert.ok(validateLine({ ...line, unitIds: ["imei1"] }));
});
test("impide IMEI repetido", () =>
  assert.ok(validateLine({ ...line, unitIds: ["x", "x"] })));
test("permite accesorios por cantidad", () =>
  assert.equal(validateLine({ ...line, serialized: false, unitIds: [] }), ""));
