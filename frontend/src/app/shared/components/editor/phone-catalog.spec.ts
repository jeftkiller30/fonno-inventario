import { test } from "node:test";
import assert from "node:assert/strict";
import { colorPhotos, phonePhotoForColor, phones } from "./phone-catalog";
import androidPhotos from "./phone-photos-android.json";
import xiaomiSupplement from "./phone-photos-xiaomi-supplement.json";

test("Las fotos por color corresponden a variantes del catálogo", () => {
  for (const [brand, models] of Object.entries(colorPhotos)) {
    assert.ok(Object.keys(models).length > 0, brand);
    for (const [model, colors] of Object.entries(models)) {
      const phone = phones.find(p => p.brand.toLowerCase() === brand && p.model === model);
      assert.ok(phone, `${brand} ${model}`);
      const images = new Set<string>();
      for (const [color, photo] of Object.entries(colors) as [string, { image: string; source: string }][]) {
        const variant = `${brand} ${model} ${color}`;
        assert.ok(phone.color.includes(color), variant);
        assert.match(photo.source, /^https:\/\//, variant);
        assert.match(photo.image, /^https:\/\//, variant);
        assert.ok(!images.has(photo.image), variant);
        images.add(photo.image);
        assert.equal(phonePhotoForColor(brand, model, color)?.image, photo.image);
      }
    }
  }
  assert.equal(phonePhotoForColor("Apple", "iPhone 13", ""), undefined);
  assert.equal(phonePhotoForColor("Apple", "iPhone 13", "Color no registrado"), undefined);
});

test("El suplemento Xiaomi conserva las fotos que ya existían", () => {
  for (const [model, variants] of Object.entries(androidPhotos.Xiaomi))
    for (const [color, photo] of Object.entries(variants))
      assert.equal(phonePhotoForColor("Xiaomi", model, color)?.image, photo.image);
  for (const [model, variants] of Object.entries(xiaomiSupplement))
    for (const [color, photo] of Object.entries(variants))
      assert.equal(phonePhotoForColor("Xiaomi", model, color)?.image, photo.image);
});

test("Catálogo de celulares: modelos únicos con color, capacidad, foto y fuente", () => {
  assert.ok(phones.length >= 600);
  const identities = new Set<string>();
  const aliases = new Map<string, string>();
  for (const phone of phones) {
    const identity = phone.brand + "|" + phone.model;
    assert.ok(!identities.has(identity), identity);
    identities.add(identity);
    assert.ok(phone.year >= (phone.brand === "Apple" ? 2019 : 2023), identity);
    assert.ok(phone.year <= 2026, identity);
    assert.ok(phone.color.length > 0 && phone.color.every(color => color.trim()), identity);
    assert.equal(new Set(phone.color).size, phone.color.length, identity);
    assert.ok(phone.storage.length > 0 && phone.storage.every(size => /^\d+ (GB|TB)$/.test(size)), identity);
    assert.match(phone.photo, /^https:\/\//, identity);
    assert.match(phone.source, /^https:\/\//, identity);
    assert.match(phone.memorySource, /^https:\/\//, identity);
    assert.ok(phone.memory.length > 0, identity);
    assert.equal(new Set(phone.memory.map(m => m.ram + "|" + m.storage)).size, phone.memory.length, identity);
    for (const memory of phone.memory) {
      assert.match(memory.ram, /^\d+(?:\.\d+)? GB$/, identity);
      assert.ok(phone.storage.includes(memory.storage), identity);
    }
    for (const storage of phone.storage) {
      assert.ok(phone.memory.some(m => m.storage === storage), identity + " " + storage);
    }
    for (const name of [phone.model, ...phone.aliases]) {
      const key = phone.brand + "|" + name.toLowerCase().replace(/[^a-z0-9+]/g, "");
      assert.ok(!aliases.has(key) || aliases.get(key) === phone.model, key);
      aliases.set(key, phone.model);
    }
  }
});

test("RAM y almacenamiento: conserva parejas reales y excluye RAM virtual", () => {
  const variants = (brand: string, model: string) =>
    phones.find(p => p.brand === brand && p.model === model)!.memory.map(m => m.ram + "|" + m.storage);
  assert.ok(variants("Samsung", "Galaxy A55").includes("8 GB|128 GB"));
  assert.ok(variants("Samsung", "Galaxy A55").includes("12 GB|256 GB"));
  assert.ok(!variants("Samsung", "Galaxy A55").includes("12 GB|128 GB"));
  assert.deepEqual(variants("Honor", "X6b Plus"), ["8 GB|256 GB"]);
  assert.deepEqual(variants("Honor", "X8e s"), ["6 GB|256 GB"]);
  assert.deepEqual(variants("Apple", "iPhone 11"), ["4 GB|64 GB", "4 GB|128 GB", "4 GB|256 GB"]);
});

test("El catálogo cubre todas las familias de iPhone desde el 11 y las marcas Android", () => {
  const expected: Record<string, string[]> = {
    Apple: [
      "iPhone 11", "iPhone 11 Pro", "iPhone 11 Pro Max",
      "iPhone 12", "iPhone 12 mini", "iPhone 12 Pro", "iPhone 12 Pro Max",
      "iPhone 13", "iPhone 13 mini", "iPhone 13 Pro", "iPhone 13 Pro Max",
      "iPhone 14", "iPhone 14 Plus", "iPhone 14 Pro", "iPhone 14 Pro Max",
      "iPhone 15", "iPhone 15 Plus", "iPhone 15 Pro", "iPhone 15 Pro Max",
      "iPhone 16", "iPhone 16 Plus", "iPhone 16 Pro", "iPhone 16 Pro Max", "iPhone 16e",
      "iPhone 17", "iPhone 17 Pro", "iPhone 17 Pro Max", "iPhone 17e", "iPhone Air",
      "iPhone 18 Pro", "iPhone 18 Pro Max", "iPhone Duo",
      "iPhone SE (2.ª generación)", "iPhone SE (3.ª generación)",
    ],
    Honor: ["90", "200", "200 Pro", "300", "400", "600", "Magic5 Pro", "Magic8 Pro", "X6a Plus", "X7c 4G", "X7c 5G", "X8e s"],
    Samsung: ["Galaxy S23", "Galaxy S24+", "Galaxy S25 Ultra", "Galaxy S26 Ultra", "Galaxy A55", "Galaxy A57", "Galaxy Z Fold8", "W27"],
    Xiaomi: ["13", "14", "15", "17", "Redmi Note 13 4G", "Redmi Note 13 5G", "Poco F5", "Poco F8 Ultra"],
    Motorola: ["Moto G84", "Moto G54", "Moto G85", "Edge 40", "Edge 60", "Edge 70", "Razr 40", "Razr 70"],
  };
  for (const [brand, models] of Object.entries(expected)) {
    const available = new Set(phones.filter(phone => phone.brand === brand).map(phone => phone.model));
    for (const model of models) assert.ok(available.has(model), brand + " " + model);
  }
});
