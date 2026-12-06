import "@angular/compiler";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Injector, runInInjectionContext } from "@angular/core";
import { FormBuilder } from "@angular/forms";
import { EditorComponent } from "./editor.component";
import { modules } from "../../../core/models/catalog.config";
import { ApiService } from "../../../core/services/api.service";
import { UiService } from "../../../core/services/ui.service";
import { ResourcesService } from "../../../core/services/resources.service";

for (const kind of ["cellphone", "accessory"] as const) {
  test(`Registro ${kind}: campos, validación y envío del tipo correcto`, async () => {
    const saved: any[] = [];
    const existingAccessory = {
      id: "previous-accessory", serialized: false, brandId: "brand", categoryId: "chargers",
      name: "Cargador metálico T70", model: "Kit T70", color: "Gris",
      image: "/api/product-images/12345678-1234-1234-1234-123456789abc.jpg",
    };
    const injector = Injector.create({
      providers: [
        { provide: FormBuilder, useValue: new FormBuilder() },
        {
          provide: ApiService,
          useValue: {
            get: async (path: string) =>
              path === "lookups"
                ? {
                    categories: [
                      { id: "phones", name: "Celulares" },
                      { id: "chargers", name: "Cargadores" },
                      { id: "audio", name: "Audífonos" },
                    ],
                    brands: [
                      { id: "brand", name: "Samsung" },
                      { id: "honor", name: "Honor" },
                      { id: "apple", name: "Apple" },
                      { id: "xiaomi", name: "Xiaomi" },
                      { id: "jbl", name: "JBL" },
                    ],
                    products: [
                      existingAccessory,
                      { serialized: true, model: "A55", brandId: "brand", color: "Color incorrecto", storage: "128 GB" },
                      { serialized: true, model: "Modelo anterior", brandId: "brand", color: "Plata", storage: "64 GB" },
                    ],
                    locations: [
                      { id: "warehouse", name: "Central", kind: "WAREHOUSE" },
                    ],
                  }
                : { role: "GENERAL" },
          },
        },
        {
          provide: ResourcesService,
          useValue: {
            for: () => ({ create: async (data: any) => saved.push(data) }),
          },
        },
        {
          provide: UiService,
          useValue: {
            notify: () => {},
            fail: (e: unknown) => {
              throw e;
            },
          },
        },
      ],
    });
    try {
      const editor = runInInjectionContext(
        injector,
        () => new EditorComponent(),
      );
      editor.module = "products";
      editor.config = modules.products;
      editor.productKind = kind;
      await editor.ngOnInit();
      assert.equal(editor.form.get("initialLocationId")?.value, "");
      assert.equal(editor.form.get("purchasePrice"), null);
      assert.equal(!!editor.form.get("name"), kind === "accessory");
      assert.equal(!!editor.form.get("model"), kind === "cellphone");
      assert.equal(editor.options.brands.some((brand: { id: string }) => brand.id === "jbl"), kind === "accessory");
      assert.equal(!!editor.form.get("categoryId"), kind === "accessory");
      assert.equal(!!editor.form.get("initialImei"), kind === "cellphone");
      assert.equal(!!editor.form.get("storage"), kind === "cellphone");
      assert.equal(!!editor.form.get("initialQuantity"), kind === "accessory");
      assert.equal(
        editor.options.categories[0].id,
        kind === "cellphone" ? "phones" : "chargers",
      );
      if (kind === "cellphone") {
        editor.form.patchValue({ brandId: "honor" });
        editor.searchModel("x");
        const matches = editor.modelSuggestions.map(p => p.model);
        assert.ok(["X7c 4G", "X7c 5G", "X8b", "X6b Plus"].every(model => matches.includes(model)));
        editor.searchModel("lite 20");
        assert.ok(editor.modelSuggestions.some(p => p.model === "200 Lite"));
        editor.chooseModel("200 Lite");
        assert.deepEqual(editor.choices("color"), ["Azul estelar", "Aquamarino", "Negro medianoche"]);
        assert.equal(editor.phonePhoto, "");
        editor.form.patchValue({ color: "Azul estelar" });
        editor.chooseMemory("8 GB|256 GB");
        assert.equal(editor.form.controls["ram"].value, "8 GB");
        editor.searchModel("honor x8b");
        assert.equal(editor.form.controls["color"].value, "");
        assert.equal(editor.form.controls["storage"].value, "");
        assert.equal(editor.form.controls["ram"].value, "");
        assert.deepEqual(editor.choices("color"), ["Aquamarino", "Plata titanio", "Negro medianoche", "Azul"]);
        editor.form.patchValue({ brandId: "brand" });
        editor.chooseModel("Galaxy A05");
        const a05Photos = editor.choices("color").map((color) => {
          editor.form.patchValue({ color });
          assert.match(editor.phonePhoto, /^https:\/\/images\.samsung\.com\//);
          return editor.phonePhoto;
        });
        assert.equal(a05Photos.length, 3);
        assert.equal(new Set(a05Photos).size, 3);
        editor.form.patchValue({ brandId: "xiaomi" });
        const xiaomiPhotos = new Set<string>();
        for (const [model, colors] of Object.entries({
          "18 Pro": ["Negro", "Blanco", "Rosa", "Rojo", "Azul"],
          "18 Pro Max": ["Negro", "Blanco", "Rosa", "Rojo", "Azul"],
          "18 Fold": ["Negro", "Blanco dorado", "Rojo"],
        })) {
          editor.chooseModel(model);
          assert.deepEqual(editor.choices("color"), colors);
          for (const color of colors) {
            editor.form.patchValue({ color });
            assert.match(editor.phonePhoto, /^https:\/\//, `${model} ${color}`);
            xiaomiPhotos.add(editor.phonePhoto);
          }
        }
        assert.equal(xiaomiPhotos.size, 13);
        editor.form.patchValue({ brandId: "honor" });
        editor.form.patchValue({ brandId: "brand" });
        assert.equal(editor.modelQuery, "");
        assert.equal(editor.selectedPhone, undefined);
        editor.searchModel("x8");
        assert.equal(editor.modelSuggestions.length, 0);
        assert.equal(editor.form.controls["model"].valid, false);
        editor.searchModel("anterior");
        editor.chooseModel(editor.modelSuggestions[0].model);
        assert.deepEqual(editor.choices("color"), ["Plata"]);
        editor.form.patchValue({ color: "Plata" });
        assert.equal(editor.phonePhoto, "");
        editor.form.patchValue({ image: "/api/product-images/manual.jpg" });
        assert.equal(editor.phonePhoto, "/api/product-images/manual.jpg");
        editor.form.patchValue({ brandId: "apple" });
        editor.chooseModel("iPhone 13");
        assert.equal(editor.phonePhoto, "");
        editor.form.patchValue({ color: "Azul" });
        const bluePhoto = editor.phonePhoto;
        assert.match(bluePhoto, /iphone13_blue/);
        editor.form.patchValue({ image: "/api/product-images/manual.jpg", color: "Rosa" });
        const pinkPhoto = editor.phonePhoto;
        assert.match(pinkPhoto, /iphone13_pink/);
        assert.equal(editor.form.get("image")?.value, "");
        editor.phonePhotoFailed(pinkPhoto);
        assert.equal(editor.phonePhoto, "");
        editor.form.patchValue({ color: "Azul" });
        assert.equal(editor.phonePhoto, bluePhoto);
        editor.form.patchValue({ brandId: "brand" });
        editor.searchModel("55");
        editor.chooseModel(editor.modelSuggestions[0].model);
        assert.ok(!editor.choices("color").includes("Color incorrecto"));
      } else {
        editor.form.patchValue({ name: "520 jbl" });
        const headphones = editor.accessorySuggestions.find(option => option.color === "Negro");
        assert.ok(headphones);
        editor.chooseAccessory(headphones);
        assert.equal(editor.form.get("brandId")?.value, "jbl");
        assert.equal(editor.form.get("categoryId")?.value, "audio");
        assert.match(editor.imagePreview, /Tune_520BT.*_Black/);
        editor.form.patchValue({ color: "Azul" });
        assert.match(editor.imagePreview, /Tune_520BT.*_Blue/);

        editor.form.patchValue({
          name: "Cargador Samsung 25W", brandId: "brand", categoryId: "chargers",
          color: "Negro",
        });
        assert.match(editor.imagePreview, /^\/assets\/products\/accessories\/samsung-.*\.png$/);
        editor.form.patchValue({ color: "Rojo" });
        assert.equal(editor.imagePreview, "");
      }
      editor.form.patchValue({
        code: "TEST",
        name: "Prueba",
        brandId: "brand",
        initialLocationId: "warehouse",
        ...(kind === "cellphone"
          ? {
              model: "A55",
              color: "Azul hielo",
              storage: "128 GB",
              ram: "8 GB",
              initialImei: "123456789012345",
            }
          : { initialQuantity: 12, name: "Cargador metalico T70", color: "Gris" }),
      });
      if (kind === "cellphone") {
        editor.form.patchValue({ ram: "12 GB" });
        await assert.rejects(editor.submit(), /combinación de RAM/);
        assert.equal(saved.length, 0);
        editor.chooseMemory("8 GB|128 GB");
      } else {
        assert.equal(editor.imagePreview, existingAccessory.image);
        assert.equal(editor.isAutomaticAccessoryPhoto, true);
        editor.form.patchValue({ color: "Verde" });
        assert.equal(editor.imagePreview, "");
        editor.form.patchValue({ color: "Gris" });
      }
      await editor.submit();
      assert.equal(saved.length, 1);
      assert.equal(saved[0].serialized, kind === "cellphone");
      assert.equal(saved[0].initialLocationId, "warehouse");
      if (kind === "accessory") {
        assert.equal(saved[0].initialQuantity, 12);
        assert.equal(saved[0].initialImei, undefined);
        assert.equal(saved[0].image, existingAccessory.image);
        editor.accessoryPhotoFailed(existingAccessory.image);
        assert.equal(editor.imagePreview, "");
      } else {
        assert.equal(saved[0].name, "Samsung Galaxy A55");
        assert.equal(saved[0].categoryId, "phones");
        assert.equal(saved[0].model, "Galaxy A55");
        assert.equal(saved[0].ram, "8 GB");
        assert.equal(saved[0].storage, "128 GB");
        assert.match(saved[0].image, /^https:\/\//);
        assert.equal(saved[0].image, editor.phonePhoto);
        const legacy = runInInjectionContext(injector, () => new EditorComponent());
        legacy.module = "products";
        legacy.config = modules.products;
        legacy.record = {
          ...saved[0], id: "previous",
          color: "Azul (registro anterior)", storage: "64 GB", ram: "",
        };
        await legacy.ngOnInit();
        assert.ok(legacy.choices("color").includes("Azul (registro anterior)"));
        assert.ok(legacy.choices("storage").includes("64 GB"));
        assert.equal(legacy.memorySelection, "|64 GB");
        assert.ok(legacy.memoryChoices.some(m => m.ram === "" && m.storage === "64 GB"));
        legacy.form.patchValue({ brandId: "honor" });
        legacy.chooseModel("X8b");
        assert.ok(!legacy.choices("color").includes("Azul (registro anterior)"));
        assert.ok(!legacy.choices("storage").includes("64 GB"));
        assert.ok(!legacy.memoryChoices.some(m => m.ram === ""));
        assert.equal(legacy.memorySelection, "");
      }
    } finally {
      injector.destroy();
    }
  });
}
