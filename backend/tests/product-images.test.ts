import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeProductImage, storeProductImage, productImageDirectory } from "../src/services/product-images.js";
import { readFile, unlink } from "node:fs/promises";
import { join, basename } from "node:path";
import { schemas } from "../src/validators/schemas.js";

const pixel = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
test("Imagen de producto: admite PNG y verifica la firma real del archivo", () => {
  const result = decodeProductImage("data:image/png;base64," + pixel);
  assert.equal(result.extension, "png");
  assert.ok(result.data.length > 8);
  assert.throws(() => decodeProductImage("data:image/jpeg;base64," + pixel));
  assert.throws(() => decodeProductImage("data:image/svg+xml;base64,PHN2Zz4="));
  assert.throws(() => decodeProductImage("data:image/png;base64,%%%"));
  assert.throws(() => decodeProductImage("data:image/png;base64," + "A".repeat(700000)));
});
test("Imagen de producto: admite su archivo persistente y rechaza rutas ajenas", () => {
  const image = schemas.products.shape.image;
  assert.ok(image.safeParse("/api/product-images/93aeb7f1-e42d-4f6f-a472-58941cccda4e.jpg").success);
  assert.ok(image.safeParse("https://example.com/product.png").success);
  assert.ok(image.safeParse("/assets/products/accessories/samsung-25w-negro.png").success);
  assert.equal(image.safeParse("/assets/products/accessories/../another.png").success, false);
  assert.equal(image.safeParse("/api/product-images/../../secret.png").success, false);
  assert.equal(image.safeParse("javascript:alert(1)").success, false);
});

test("Imagen de producto: persiste el archivo con nombre único sin depender del original", async () => {
  const stored = await storeProductImage("data:image/png;base64," + pixel);
  assert.match(stored.url, /^\/api\/product-images\/[a-f0-9-]{36}\.png$/);
  const file = join(productImageDirectory, basename(stored.url));
  try { assert.deepEqual(await readFile(file), Buffer.from(pixel, "base64")); }
  finally { await unlink(file); }
});
