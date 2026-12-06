import { isUploadedProductPhoto, phonePhotoForColor, phones } from "./phone-catalog";
import {
  accessoryOptions, automaticAccessoryPhoto, isAccessoryPhotoSource, sameAccessoryIdentity,
  type AccessoryIdentity, type AccessorySuggestion,
} from "./accessory-photo";
import { MemoryVariant, memoryLabel } from "../../../core/models/product-memory";
import { DialogDirective } from "../../directives/dialog.directive";

import { ResourcesService } from "../../../core/services/resources.service";

import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  inject,
} from "@angular/core";

import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";

import { ModuleConfig } from "../../../core/models/catalog.config";

import { ApiService } from "../../../core/services/api.service";

import { UiService } from "../../../core/services/ui.service";

import { IconoComponent } from "../icono/icono.component";

interface PhoneOption {
  model: string;
  aliases: string[];
  color: string[];
  storage: string[];
  memory: MemoryVariant[];
}

function searchable(value: string) {
  return (value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9+]+/g, " ").trim();
}

@Component({
  selector: "app-editor",

  standalone: true,

  imports: [DialogDirective, ReactiveFormsModule, FormsModule, IconoComponent],

  templateUrl: "./editor.component.html",

  styleUrl: "./editor.component.scss",
})
export class EditorComponent implements OnInit {
  @Input({ required: true }) config!: ModuleConfig;

  @Input({ required: true }) module = "";

  @Input() record: any;
  @Input() productKind: "cellphone" | "accessory" = "cellphone";

  get isCellphone() {
    return this.record
      ? !!this.record.serialized
      : this.productKind === "cellphone";
  }
  get productTitle() {
    return this.isCellphone ? "celular" : "accesorio";
  }
  fieldIcon(key: string) {
    return (
      (
        {
          code: "barcode",
          name: "tag",
          model: "smartphone",
          brandId: "tag",
          categoryId: "smartphone",
          color: "palette",
          storage: "hard-drive",
          minStock: "boxes",
          initialQuantity: "package",
          initialImei: "barcode",
          initialLocationId: "warehouse",
        } as Record<string, string>
      )[key] || ""
    );
  }
  placeholder(key: string) {
    if (this.module !== "products") return "";
    return (
      (
        {
          code: this.isCellphone ? "Ej. CEL-001" : "Ej. ACC-001",
          name: this.isCellphone
            ? "Ej. iPhone 13, Samsung Galaxy A55…"
            : "Ej. Cargador Samsung 25W",
          model: "Escribe el modelo",
          color: "Ej. Negro, azul, blanco",
          storage: "Selecciona RAM y almacenamiento",
          initialImei: "Ingresa el IMEI de 15 dígitos",
          description: "Características principales del producto…",
        } as Record<string, string>
      )[key] || ""
    );
  }

  @Output() closed = new EventEmitter<void>();

  @Output() saved = new EventEmitter<void>();

  resources = inject(ResourcesService);

  api = inject(ApiService);

  ui = inject(UiService);

  fb = inject(FormBuilder);

  form: FormGroup = this.fb.group({});

  options: any = {};

  busy = false;
  imageLoading = false;
  imageDragging = false;
  imageError = "";
  imageName = "";
  private imageData = "";
  private imageRequest = 0;
  private failedPhonePhotos = new Set<string>();
  private failedAccessoryPhotos = new Set<string>();
  private uploadedAccessoryImage = "";
  private accessoryOptions: AccessorySuggestion[] = [];
  private selectedAccessory?: AccessorySuggestion;
  accessoryListOpen = false;
  private modelOptions: PhoneOption[] = [];
  private modelsByName = new Map<string, PhoneOption>();
  modelQuery = "";
  modelListOpen = false;
  activeSuggestion = -1;

  get phoneBrand(): string {
    return this.options.brands?.find((b: any) => b.id === this.form.get("brandId")?.value)?.name || "";
  }

  private normalizeModel(value: string) {
    const name = searchable(value);
    const prefix = searchable(this.phoneBrand) + " ";
    return (name.startsWith(prefix) ? name.slice(prefix.length) : name).replace(/\s+/g, "");
  }

  private refreshModels() {
    const catalog = phones.filter(p => searchable(p.brand) === searchable(this.phoneBrand));
    const items: PhoneOption[] = [...catalog];
    this.modelsByName.clear();
    for (const phone of catalog) {
      for (const name of [phone.model, ...phone.aliases]) {
        this.modelsByName.set(this.normalizeModel(name), phone);
      }
    }
    const catalogNames = new Set(this.modelsByName.keys());
    for (const product of [...(this.options.products || []), this.record]) {
      if (!product?.serialized || product.brandId !== this.form.get("brandId")?.value) continue;
      const model = product.model?.trim();
      if (!model) continue;
      const key = this.normalizeModel(model);
      if (catalogNames.has(key)) continue;
      let option = this.modelsByName.get(key);
      if (!option) {
        option = { model, aliases: [], color: [], storage: [], memory: [] };
        items.push(option);
        this.modelsByName.set(key, option);
      }
      for (const field of ["color", "storage"] as const) {
        const value = product[field]?.trim();
        if (value && !option[field].some(v => searchable(v) === searchable(value))) option[field].push(value);
      }
      if (product.ram && product.storage && !option.memory.some(m =>
        m.ram === product.ram && m.storage === product.storage)) {
        option.memory.push({ ram: product.ram, storage: product.storage });
      }
    }
    this.modelOptions = items.sort((a, b) => a.model.localeCompare(b.model, "es", { numeric: true }));
  }

  private matchModel(value: string) {
    return this.modelsByName.get(this.normalizeModel(value));
  }

  get selectedPhone() {
    return this.matchModel(this.form.get("model")?.value);
  }

  get modelSuggestions() {
    const brand = searchable(this.phoneBrand);
    const words = searchable(this.modelQuery).split(" ").filter(word => word && word !== brand);
    const query = this.normalizeModel(this.modelQuery);
    return this.modelOptions.filter(p => [p.model, ...p.aliases].some(alias => {
      const text = this.normalizeModel(alias);
      return words.every(word => text.includes(word) || (word.startsWith(brand) && text.includes(word.slice(brand.length))));
    })).sort((a, b) =>
      Number(this.normalizeModel(b.model).startsWith(query)) - Number(this.normalizeModel(a.model).startsWith(query)));
  }

  searchModel(query: string) {
    this.form.controls["model"].markAsDirty();
    const exact = this.matchModel(query)?.model || "";
    if (this.form.controls["model"].value !== exact) this.form.controls["model"].setValue(exact);
    this.modelQuery = query;
    this.activeSuggestion = -1;
    this.modelListOpen = true;
  }

  chooseModel(model: string) {
    this.form.controls["model"].markAsDirty();
    if (model !== this.form.controls["model"].value) this.form.controls["model"].setValue(model);
    this.modelQuery = model;
    this.modelListOpen = false;
    this.activeSuggestion = -1;
  }

  finishModelSearch() {
    this.modelListOpen = false;
    this.activeSuggestion = -1;
    this.form.controls["model"].markAsTouched();
    if (this.selectedPhone) this.modelQuery = this.selectedPhone.model;
  }

  modelKey(event: KeyboardEvent) {
    if (!this.phoneBrand || event.isComposing) return;
    const suggestions = this.modelSuggestions;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      this.modelListOpen = true;
      this.moveSuggestion(event, suggestions.length, "model-option-");
    } else if (event.key === "Enter") {
      event.preventDefault();
      const choice = suggestions[Math.max(0, this.activeSuggestion)];
      if (this.modelListOpen && choice) this.chooseModel(choice.model);
    } else if (event.key === "Escape" && this.modelListOpen) {
      event.stopPropagation();
      this.finishModelSearch();
    }
  }

  private moveSuggestion(event: KeyboardEvent, count: number, idPrefix: string) {
    event.preventDefault();
    if (!count) return;
    this.activeSuggestion = event.key === "ArrowDown"
      ? (this.activeSuggestion + 1) % count
      : (this.activeSuggestion <= 0 ? count : this.activeSuggestion) - 1;
    requestAnimationFrame(() => document.getElementById(idPrefix + this.activeSuggestion)
      ?.scrollIntoView({ block: "nearest" }));
  }

  get accessorySuggestions() {
    const query = searchable(this.form.get("name")?.value || "");
    if (!query) return [];
    const words = query.split(" ");
    const compact = query.replace(/\s/g, "");
    const brand = this.form.get("brandId")?.value;
    const category = this.form.get("categoryId")?.value;
    return this.accessoryOptions
      .filter(option => words.every(word => option.search.replace(/\s/g, "").includes(word)))
      .map(option => {
        const name = searchable(option.name).replace(/\s/g, "");
        const score = (name.startsWith(compact) ? 4 : name.includes(compact) ? 2 : 0)
          + Number(option.brandId === brand) + Number(option.categoryId === category);
        return { option, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map(result => result.option);
  }

  openAccessorySearch() {
    this.accessoryListOpen = true;
    this.activeSuggestion = -1;
  }

  finishAccessorySearch() {
    this.accessoryListOpen = false;
    this.activeSuggestion = -1;
  }

  chooseAccessory(option: AccessorySuggestion) {
    if (!sameAccessoryIdentity(this.accessoryIdentity, option)) this.clearImage();
    this.selectedAccessory = option;
    const { name, brandId, categoryId, color } = option;
    this.form.patchValue({ name, brandId, categoryId, color });
    this.form.markAsDirty();
    this.finishAccessorySearch();
  }

  accessoryKey(event: KeyboardEvent) {
    if (event.isComposing) return;
    const suggestions = this.accessorySuggestions;
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && suggestions.length) {
      this.accessoryListOpen = true;
      this.moveSuggestion(event, suggestions.length, "accessory-option-");
    } else if (event.key === "Enter" && this.accessoryListOpen && suggestions.length) {
      event.preventDefault();
      this.chooseAccessory(suggestions[Math.max(0, this.activeSuggestion)]);
    } else if (event.key === "Escape" && this.accessoryListOpen && suggestions.length) {
      event.stopPropagation();
      this.finishAccessorySearch();
    }
  }

  choices(key: string): string[] {
    const field = key === "storage" ? "storage" : "color";
    const values = this.selectedPhone?.[field] || [];
    const previous = this.record?.[field];
    return this.isOriginalModel && previous && !values.includes(previous) ? [...values, previous] : values;
  }

  private get isOriginalModel() {
    return !!this.record && this.record.brandId === this.form.get("brandId")?.value &&
      !!this.selectedPhone && this.matchModel(this.record.model) === this.selectedPhone;
  }

  memoryLabel = memoryLabel;

  memoryKey(memory: MemoryVariant) {
    return `${memory.ram}|${memory.storage}`;
  }

  get memoryChoices(): MemoryVariant[] {
    const choices = this.selectedPhone?.memory || [];
    if (!this.isOriginalModel || !this.record.storage) return choices;
    const previous = { ram: this.record.ram || "", storage: this.record.storage };
    return choices.some(m => this.memoryKey(m) === this.memoryKey(previous))
      ? choices : [...choices, previous];
  }

  get memorySelection() {
    const storage = this.form.get("storage")?.value;
    return storage ? this.memoryKey({ ram: this.form.get("ram")?.value || "", storage }) : "";
  }

  chooseMemory(key: string) {
    const memory = this.memoryChoices.find(option => this.memoryKey(option) === key);
    this.form.patchValue(memory || { ram: "", storage: "" });
    for (const field of ["ram", "storage"]) {
      this.form.controls[field].markAsDirty();
      this.form.controls[field].markAsTouched();
    }
  }

  get selectedColor(): string {
    return this.form.get("color")?.value || "";
  }

  get phonePhoto(): string {
    if (!this.selectedPhone || !this.selectedColor) return "";
    const saved: string = this.form.get("image")?.value || "";
    const variant = phonePhotoForColor(
      this.phoneBrand, this.selectedPhone.model, this.selectedColor,
    );
    const original = this.isOriginalModel && searchable(this.record?.color) === searchable(this.selectedColor);
    const manual = isUploadedProductPhoto(saved) || (original && isAccessoryPhotoSource(saved)) ? saved : "";
    const photo = [manual, variant?.image].find(url => url && !this.failedPhonePhotos.has(url));
    if (photo) return photo;

    const photos = new Set<string>();
    for (const product of this.options.products || []) {
      if (product.serialized !== true || product.brandId !== this.form.get("brandId")?.value ||
          !product.model || this.matchModel(product.model) !== this.selectedPhone ||
          searchable(product.color) !== searchable(this.selectedColor) ||
          !product.image || !isAccessoryPhotoSource(product.image)) continue;
      photos.add(product.image);
    }
    const stored = photos.size === 1 ? [...photos][0] : "";
    return this.failedPhonePhotos.has(stored) ? "" : stored;
  }

  phonePhotoFailed(url: string) {
    this.failedPhonePhotos.add(url);
    if (url === this.form.get("image")?.value) this.form.controls["image"].setValue("");
  }
  scanEnter(event: Event, key: string) {
    event.preventDefault();
    const input = event.target as HTMLInputElement;
    this.form.get(key)?.setValue(input.value.trim());
    this.form.get(key)?.markAsTouched();
    const next = key === "initialImei" ? "initialImei2" : "initialLocationId";
    input.form
      ?.querySelector<HTMLElement>(`[data-field="${next}"] :is(input, select)`)
      ?.focus();
  }

  private get accessoryIdentity(): AccessoryIdentity {
    return this.form.value;
  }

  get accessoryPhotoReady() {
    const { name, brandId, categoryId } = this.accessoryIdentity;
    return !!(name?.trim() && brandId && categoryId);
  }

  private get savedAccessoryPhoto() {
    const saved = this.form.get("image")?.value || "";
    if (!isAccessoryPhotoSource(saved) || this.failedAccessoryPhotos.has(saved)) return "";
    return saved === this.uploadedAccessoryImage || sameAccessoryIdentity(this.accessoryIdentity, this.record)
      ? saved : "";
  }

  private get accessoryPhoto() {
    const saved = this.savedAccessoryPhoto;
    if (saved) return saved;
    const identity = this.accessoryIdentity;
    const selectedImage = this.selectedAccessory?.image || "";
    if (
      sameAccessoryIdentity(identity, this.selectedAccessory) &&
      isAccessoryPhotoSource(selectedImage) &&
      !this.failedAccessoryPhotos.has(selectedImage)
    ) return selectedImage;
    const labels = {
      brand: this.options.brands?.find((b: any) => b.id === identity.brandId)?.name || "",
      category: this.options.categories?.find((c: any) => c.id === identity.categoryId)?.name || "",
    };
    return automaticAccessoryPhoto(
      sameAccessoryIdentity(identity, this.record) ? { ...identity, model: this.record.model } : identity,
      labels, this.options.products || [], this.failedAccessoryPhotos, this.record?.id,
    );
  }

  get isAutomaticAccessoryPhoto() {
    return !this.imageData && !this.savedAccessoryPhoto && !!this.accessoryPhoto;
  }

  accessoryPhotoFailed(url: string) {
    this.failedAccessoryPhotos.add(url);
    if (url === this.imageData) {
      this.imageData = "";
      this.imageName = "";
      this.imageError = "No se pudo mostrar la imagen seleccionada.";
    }
  }

  get imagePreview() {
    return this.imageData || (this.isCellphone ? this.phonePhoto : this.accessoryPhoto);
  }

  imageChosen(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void this.selectImage(file);
    input.value = "";
  }

  imageOver(event: DragEvent) {
    event.preventDefault();
    this.imageDragging = true;
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  }

  imageDropped(event: DragEvent) {
    event.preventDefault();
    this.imageDragging = false;
    const files = event.dataTransfer?.files;
    if (files?.length !== 1) {
      this.imageError = "Arrastra una sola imagen.";
      return;
    }
    void this.selectImage(files[0]);
  }

  clearImage() {
    ++this.imageRequest;
    this.imageData = "";
    this.uploadedAccessoryImage = "";
    this.imageName = "";
    this.imageError = "";
    this.imageLoading = false;
    this.form.get("image")?.setValue("");
    this.form.get("image")?.markAsDirty();
  }

  async selectImage(file: File) {
    const request = ++this.imageRequest;
    this.imageError = "";
    this.imageLoading = false;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      this.imageError = "Selecciona una imagen JPG, PNG o WebP.";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.imageError = "La imagen debe pesar como máximo 5 MB.";
      return;
    }
    this.imageLoading = true;
    let bitmap: ImageBitmap | undefined;
    try {
      bitmap = await createImageBitmap(file);
      const ratio = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("No se pudo preparar la imagen.");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let data = canvas.toDataURL("image/jpeg", 0.85);
      if (data.length > 680000) data = canvas.toDataURL("image/jpeg", 0.65);
      if (data.length > 680000)
        throw new Error(
          "La imagen es demasiado compleja. Prueba con una de menor resolución.",
        );
      if (request !== this.imageRequest) return;
      this.imageData = data;
      this.imageName = file.name;
      this.form.get("image")?.markAsDirty();
    } catch (error) {
      if (request === this.imageRequest)
        this.imageError =
          error instanceof Error ? error.message : "No se pudo leer la imagen.";
    } finally {
      bitmap?.close();
      if (request === this.imageRequest) this.imageLoading = false;
    }
  }

  get fields() {
    let fields = (this.config.fields || []).filter(
      (f) =>
        !this.record ||
        !["initialImei", "initialImei2", "initialLocationId"].includes(f.key),
    );
    if (this.module !== "products") return fields;
    fields = fields.filter(
      (f) =>
        f.key !== "serialized" &&
        (!this.isCellphone || !["name", "categoryId", "minStock"].includes(f.key)) &&
        (this.isCellphone || !["model", "storage", "initialImei"].includes(f.key)),
    );
    fields = fields.map((f) => ({
      ...f,
      label:
        f.key === "name"
          ? `Nombre del ${this.productTitle}`
          : f.key === "initialImei"
              ? "IMEI 1"
              : f.key === "initialLocationId"
                ? "Lugar de ingreso inicial"
                : f.label.replace(" (celulares)", ""),
      required:
        f.key === "model"
          ? this.isCellphone
          : f.required ||
            (this.isCellphone &&
              ["color", "storage", "initialImei", "initialLocationId"].includes(
                f.key,
              )),
    }));
    if (!this.record && this.isCellphone)
      fields.push({
        key: "initialImei2",
        label: "IMEI 2 (opcional)",
        type: "text",
        required: false,
        pattern: "^\\d{15}$",
      });
    if (!this.record && !this.isCellphone)
      fields.splice(
        fields.findIndex((f) => f.key === "minStock"),
        0,
        {
          key: "initialQuantity",
          label: "Stock inicial",
          type: "number",
          required: true,
          min: 0,
          max: 100000,
          value: 0,
        },
      );
    const order = this.isCellphone ? [
      "brandId", "model", "color", "storage", "initialImei", "initialImei2",
      "initialLocationId", "description", "code", "image", "active",
    ] : [
      "code",
      "name",
      "brandId",
      "categoryId",
      "color",
      "storage",
      "minStock",
      "initialImei",
      "initialImei2",
      "initialLocationId",
      "description",
      "initialQuantity",
      "image",
      "active",
    ];
    return fields
      .filter((f) => this.record || f.key !== "active")
      .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  }

  async ngOnInit() {
    const controls: any = {};

    for (const f of this.fields) {
      const v = [];

      if (f.required) v.push(Validators.required);

      if (f.type === "email") v.push(Validators.email);

      if (f.type === "number")
        v.push(Validators.min(f.min || 0), Validators.max(f.max || 9999999));

      if (f.pattern) v.push(Validators.pattern(f.pattern));

      if (f.type === "password") v.push(Validators.minLength(12));

      if (f.type === "url")
        v.push(
          Validators.pattern(
            f.key === "image" && this.module === "products"
              ? /^(?:https?:\/\/\S+|\/api\/product-images\/[a-f0-9-]{36}\.(?:jpg|png|webp)|\/assets\/products\/accessories\/[a-z0-9-]+\.(?:png|jpg|webp))$/
              : /^https?:\/\/.+/,
          ),
        );

      controls[f.key] = [
        this.record?.[f.key] ??
          (f.key === "manager" ? this.record?.store?.manager : undefined) ??
          f.value ??
          (f.type === "checkbox" ? false : ""),

        v,
      ];
    }

    if (this.module === "products" && this.isCellphone) {
      controls["ram"] = [this.record?.ram || "", this.record ? [] : [Validators.required]];
    }
    this.form = this.fb.group(controls);
    if (this.module === "products" && this.isCellphone) {
      this.form.controls["brandId"].valueChanges.subscribe(() => {
        this.refreshModels();
        this.modelListOpen = false;
        this.activeSuggestion = -1;
        this.form.controls["model"].setValue("");
      });
      this.form.controls["model"].valueChanges.subscribe(() => {
        this.modelQuery = this.form.controls["model"].value || "";
        this.clearImage();
        this.form.patchValue({ color: "", storage: "", ram: "" });
      });
      let previousColor = this.selectedColor;
      this.form.controls["color"].valueChanges.subscribe((color) => {
        if (color === previousColor) return;
        previousColor = color;
        this.clearImage();
      });
    }

    try {
      this.options = await this.api.get("lookups");
      if (this.module === "products") {
        this.options.categories = this.options.categories.filter(
          (c: any) =>
            this.record?.categoryId === c.id ||
            /^celular(?:es)?$/.test(searchable(c.name)) === this.isCellphone,
        );
        if (this.isCellphone) {
          this.options.brands = this.options.brands.filter((brand: { name: string }) => searchable(brand.name) !== "jbl");
          this.refreshModels();
          this.modelQuery = this.selectedPhone?.model || this.form.controls["model"].value;
        } else {
          this.accessoryOptions = accessoryOptions(this.options.products || [], this.options.brands, this.options.categories);
        }
      }

      const user = await this.api.get("auth/me");

      this.options.ownLocations = this.options.locations.filter(
        (l: any) => user.role === "GENERAL" || l.id === user.locationId,
      );

      this.options.ownStores = this.options.ownLocations.filter(
        (l: any) => l.kind === "STORE",
      );

      this.options.initialLocations = this.options.ownLocations.filter(
        (l: any) => ["WAREHOUSE", "STORE"].includes(l.kind),
      );

      for (const f of this.fields) {
        if (
          f.type === "select" &&
          f.key !== "initialLocationId" &&
          this.options[f.lookup || ""]?.length === 1 &&
          !this.record
        )
          this.form.controls[f.key].setValue(
            this.options[f.lookup || ""][0].id,
          );
      }

      if (
        !this.record &&
        this.module === "products" &&
        !this.isCellphone &&
        !this.form.controls["minStock"].dirty
      )
        this.form.patchValue({
          minStock: this.options.defaults?.minStock ?? 5,
        });
    } catch (e) {
      this.ui.fail(e);
    }
  }

  async submit() {
    this.form.markAllAsTouched();

    if (this.form.invalid || this.imageLoading) return;

    this.busy = true;

    try {
      const data = this.form.getRawValue();

      if (this.module === "products") {
        data.serialized = this.isCellphone;
        if (this.isCellphone) {
          if (!this.record) data.minStock = this.options.defaults?.minStock ?? 5;
          const phone = this.selectedPhone;
          if (!phone) throw new Error("Selecciona un modelo de la marca elegida.");
          if (!this.choices("color").includes(data.color))
            throw new Error("Selecciona un color disponible para el modelo.");
          if (!this.memoryChoices.some(memory =>
            memory.ram === data.ram && memory.storage === data.storage))
            throw new Error("Selecciona una combinación de RAM y almacenamiento disponible para el modelo.");
          const category = this.options.categories.find((c: any) => searchable(c.name) === "celulares")
            ?? this.options.categories.find((c: any) => /celular/i.test(c.name));
          data.categoryId = this.record?.categoryId || category?.id;
          if (!data.categoryId) throw new Error("Activa la categoría Celulares para registrar el equipo.");
          data.model = phone.model;
          const sameModel = this.record?.brandId === data.brandId && this.matchModel(this.record?.model) === phone;
          data.name = sameModel && this.record.name ? this.record.name
            : searchable(phone.model).startsWith(searchable(this.phoneBrand) + " ")
              ? phone.model : this.phoneBrand + " " + phone.model;
          data.image = this.phonePhoto;
        }
        if (!data.initialImei2) delete data.initialImei2;
        if (data.initialImei2 && data.initialImei2 === data.initialImei)
          throw new Error("Los dos IMEI deben ser diferentes.");
        if (!this.isCellphone) {
          data.image = this.accessoryPhoto;
          delete data.initialImei;
          if (
            !this.record &&
            data.initialQuantity > 0 &&
            !data.initialLocationId
          )
            throw new Error(
              "Seleccione el almacén para ingresar el stock inicial.",
            );
        }
        if (!data.initialImei) delete data.initialImei;

        if (!data.initialLocationId) delete data.initialLocationId;

        if (
          !this.record &&
          data.serialized &&
          (!data.color?.trim() ||
            !data.storage?.trim() ||
            !data.initialImei ||
            !data.initialLocationId)
        )
          throw new Error(
            "Complete color, capacidad, IMEI y almacén del celular.",
          );
      }

      if (this.module === "stock-counts")
        data.imeis = String(data.imeis || "")
          .split(/[\s,;]+/)
          .filter(Boolean);

      if (this.module === "users") {
        if (!data.password) delete data.password;

        if (!data.dni) data.dni = null;

        if (!data.locationId) data.locationId = null;
      }

      if (this.module === "products" && this.imageData) {
        const uploaded = await this.api.post<{ url: string }>(
          "product-images",
          { image: this.imageData },
        );
        data.image = uploaded.url;
        if (!this.isCellphone) this.uploadedAccessoryImage = uploaded.url;
        this.form.get("image")?.setValue(uploaded.url);
        this.imageData = "";
      }

      if (this.record)
        await this.resources.for(this.module).update(this.record.id, data);
      else await this.resources.for(this.module).create(data);

      this.ui.notify("Cambios guardados.");

      this.saved.emit();
    } catch (e) {
      this.ui.fail(e);
    } finally {
      this.busy = false;
    }
  }
}
