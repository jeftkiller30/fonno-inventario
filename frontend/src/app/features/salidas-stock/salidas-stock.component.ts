import { DatePipe } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, OnInit, inject, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { inventoryNavigation } from "../../core/models/inventory-navigation";
import { memoryLabel } from "../../core/models/product-memory";
import { ApiService } from "../../core/services/api.service";
import { AuthService } from "../../core/services/auth.service";
import { IconoComponent } from "../../shared/components/icono/icono.component";

interface Location {
  id: string;
  name: string;
  kind: string;
}

interface Product {
  id: string;
  name: string;
  model: string;
  color: string;
  ram: string;
  storage: string;
}

interface PhoneUnit {
  id: string;
  imei: string;
  imei2: string | null;
}

interface Unit extends PhoneUnit {
  product: Product;
}

interface ProductStock {
  available: number;
  product: Product & {
    code: string;
    serialized: boolean;
    brand?: { name: string };
    category?: { name: string };
  };
}

type SearchableProduct = ProductStock & { searchText: string };

function normalizeSearch(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}+/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function matchingProducts(products: SearchableProduct[], query: string) {
  const terms = normalizeSearch(query).split(" ").filter(Boolean);
  return terms.length ? products.filter(row => terms.every(term => row.searchText.includes(term))) : products;
}

type OutMode = "phone" | "accessory";

interface StockOut {
  id: string;
  number: string;
  createdAt: string;
  location: Pick<Location, "id" | "name">;
  product: Product;
  user: { name: string };
  imei: string | null;
  imei2: string | null;
  externalReference: string | null;
  quantity: number;
  balance: number;
}

@Component({
  selector: "app-salidas-stock",
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink, RouterLinkActive, IconoComponent],
  templateUrl: "./salidas-stock.component.html",
  styleUrl: "./salidas-stock.component.scss",
})
export class SalidasStockComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly imeiInput = viewChild<ElementRef<HTMLInputElement>>("imeiInput");
  private readonly modelInput = viewChild<ElementRef<HTMLInputElement>>("modelInput");
  readonly auth = inject(AuthService);
  readonly navigation = inventoryNavigation;
  readonly memoryLabel = memoryLabel;
  readonly pageSize = 20;
  private lookupVersion = 0;
  private stockVersion = 0;
  private unitsVersion = 0;
  private historyVersion = 0;
  private readonly unitPageSize = 12;
  private phoneProductId = "";
  private phoneSuggestionIndex = -1;
  private phoneSuggestionsClosed = false;

  locations: Location[] = [];
  locationLoading = true;
  locationError = "";
  locationId = "";
  mode: OutMode = "phone";
  imei = "";
  phoneQuery = "";
  externalReference = "";
  preview: { unit: Unit; locationId: string; imei: string } | null = null;
  lookupLoading = false;
  saving = false;
  formError = "";
  success = "";
  phoneModels: SearchableProduct[] = [];
  phoneUnits: PhoneUnit[] = [];
  unitsLoading = false;
  unitsError = "";
  unitsPage = 1;
  unitsTotal = 0;
  accessories: SearchableProduct[] = [];
  accessoryQuery = "";
  accessoryId = "";
  quantity: number | null = 1;
  stockLoading = false;
  stockError = "";

  history: StockOut[] = [];
  historyLocationId = "";
  historyLoading = true;
  historyError = "";
  total = 0;
  page = 1;

  get writable() {
    return this.auth.can("stock-outs:write");
  }

  get totalPages() {
    return Math.max(1, Math.ceil(this.total / this.pageSize));
  }

  get selectedLocation() {
    return this.locations.find(location => location.id === this.locationId);
  }

  get canLookup() {
    return this.writable && this.mode === "phone" && !!this.selectedLocation &&
      /^\d{15}$/.test(this.imei) && !this.lookupLoading && !this.saving;
  }

  get showImeiCount() {
    return !!this.imei;
  }

  get imeiInvalid() {
    return this.imei.length > 15 || /\D/.test(this.imei);
  }

  get searchingPhoneModel() {
    return this.mode === "phone" && !!this.selectedLocation &&
      normalizeSearch(this.phoneQuery).length > 0;
  }

  get filteredPhoneModels() {
    if (!this.searchingPhoneModel) return [];
    const query = normalizeSearch(this.phoneQuery);
    return matchingProducts(this.phoneModels, query)
      .map(row => {
        const labels = [row.product.model, row.product.name, row.product.code]
          .map(label => normalizeSearch(label ?? ""));
        const rank = labels.includes(query) ? 0
          : labels.some(label => label.startsWith(query)) ? 1
          : labels.some(label => label.includes(" " + query)) ? 2 : 3;
        return { row, rank };
      })
      .sort((a, b) => a.rank - b.rank)
      .map(({ row }) => row);
  }

  get visiblePhoneModels() {
    return this.filteredPhoneModels.slice(0, 8);
  }

  get phoneSuggestionsOpen() {
    return !this.phoneSuggestionsClosed && !this.selectedPhoneModel && !this.preview &&
      this.visiblePhoneModels.length > 0;
  }

  get activePhoneSuggestionId(): string | null {
    const row = this.phoneSuggestionsOpen ? this.visiblePhoneModels[this.phoneSuggestionIndex] : undefined;
    return row ? "phone-option-" + row.product.id : null;
  }

  get canSearchPhone() {
    return !this.saving && this.phoneSuggestionsOpen &&
      (this.phoneSuggestionIndex >= 0 || this.filteredPhoneModels.length === 1);
  }

  get selectedPhoneModel() {
    return this.phoneModels.find(row => row.product.id === this.phoneProductId);
  }

  get unitsTotalPages() {
    return Math.max(1, Math.ceil(this.unitsTotal / this.unitPageSize));
  }

  get filteredAccessories() {
    return matchingProducts(this.accessories, this.accessoryQuery);
  }

  get visibleAccessories() {
    return this.filteredAccessories.slice(0, 8);
  }

  get selectedAccessory() {
    return this.accessories.find(row => row.product.id === this.accessoryId);
  }

  get maxAccessoryQuantity() {
    return Math.min(this.selectedAccessory?.available ?? 0, 10000);
  }

  get validAccessoryQuantity() {
    const quantity = this.quantity;
    return quantity !== null && Number.isInteger(quantity) && quantity >= 1 &&
      quantity <= this.maxAccessoryQuantity;
  }

  get canConfirm() {
    return this.writable && !this.saving && !!this.selection;
  }

  private get selection() {
    if (this.mode === "accessory") {
      if (!this.selectedLocation || this.stockLoading || !this.selectedAccessory || !this.validAccessoryQuantity)
        return null;
      return { productId: this.selectedAccessory.product.id, quantity: this.quantity };
    }

    const preview = this.preview;
    if (!preview || preview.locationId !== this.locationId) return null;
    return { imei: preview.imei, unitId: preview.unit.id };
  }

  ngOnInit() {
    void this.loadLocations();
    void this.loadHistory();
  }

  async loadLocations() {
    this.locationLoading = true;
    this.locationError = "";
    try {
      const { locations } = await this.api.get<{ locations: Location[] }>("lookups");
      const user = this.auth.user();
      this.locations = locations
        .filter(location =>
          ["STORE", "WAREHOUSE"].includes(location.kind) &&
          (user?.role === "GENERAL" || location.id === user?.locationId),
        )
        .sort((a, b) => a.name.localeCompare(b.name, "es"));
      if (this.locations.length === 1) this.locationId = this.locations[0].id;
      if (this.writable) void this.loadProductStock();
    } catch (error) {
      this.locationError = this.errorMessage(error, "No se pudieron cargar las ubicaciones.");
    } finally {
      this.locationLoading = false;
    }
  }

  clearPreview() {
    ++this.lookupVersion;
    this.preview = null;
    this.lookupLoading = false;
    this.formError = "";
    this.success = "";
  }

  changePhoneQuery(value: string) {
    if (this.saving) return;
    this.phoneQuery = value;
    this.imei = "";
    this.resetPhoneModel();
    this.clearPreview();
  }

  changeImei(value: string) {
    if (this.saving) return;
    this.changePhoneQuery("");
    this.imei = value.replace(/[\s-]+/g, "");
  }

  private resetPhoneModel() {
    this.phoneProductId = "";
    this.phoneSuggestionIndex = -1;
    this.phoneSuggestionsClosed = false;
    this.unitsVersion++;
    this.phoneUnits = [];
    this.unitsPage = 1;
    this.unitsTotal = 0;
    this.unitsLoading = false;
    this.unitsError = "";
  }

  navigatePhoneSuggestions(event: KeyboardEvent) {
    if (this.saving || !this.searchingPhoneModel || this.selectedPhoneModel) return;
    if (event.key === "Escape" && this.phoneSuggestionsOpen) {
      event.preventDefault();
      this.phoneSuggestionsClosed = true;
      this.phoneSuggestionIndex = -1;
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const count = this.visiblePhoneModels.length;
    if (!count) return;
    event.preventDefault();
    this.phoneSuggestionsClosed = false;
    const next = this.phoneSuggestionIndex + (event.key === "ArrowDown" ? 1 : -1);
    this.phoneSuggestionIndex = next < 0 ? count - 1 : next % count;
    const document = (event.target as HTMLElement | null)?.ownerDocument;
    const optionId = this.activePhoneSuggestionId;
    if (document && optionId) document.defaultView?.requestAnimationFrame(() =>
      document.getElementById(optionId)?.scrollIntoView({ block: "nearest" }));
  }

  async searchPhone() {
    if (!this.writable || !this.canSearchPhone) return;
    const row = this.visiblePhoneModels[this.phoneSuggestionIndex] ?? this.visiblePhoneModels[0];
    if (row) await this.selectPhoneModel(row.product.id);
  }

  async selectPhoneModel(id: string) {
    if (!this.writable || this.saving || !this.selectedLocation ||
        this.mode !== "phone" || !this.phoneModels.some(row => row.product.id === id)) return;
    this.clearPreview();
    this.resetPhoneModel();
    this.phoneProductId = id;
    await this.loadPhoneUnits();
  }

  async loadPhoneUnits(page = 1) {
    const row = this.selectedPhoneModel;
    if (!this.writable || !row || !this.selectedLocation) return;
    const version = ++this.unitsVersion;
    this.unitsLoading = true;
    this.unitsError = "";
    this.phoneUnits = [];
    try {
      const result = await this.api.get<{ data: PhoneUnit[]; total: number; page: number }>("stock-outs/units", {
        locationId: this.locationId, productId: row.product.id, page, limit: this.unitPageSize,
      });
      if (version !== this.unitsVersion) return;
      this.phoneUnits = result.data;
      this.unitsPage = result.page;
      this.unitsTotal = result.total;
    } catch (error) {
      if (version === this.unitsVersion)
        this.unitsError = this.errorMessage(error, "No se pudieron consultar los IMEI disponibles.");
    } finally {
      if (version === this.unitsVersion) this.unitsLoading = false;
    }
  }

  selectPhoneUnit(unit: PhoneUnit) {
    const row = this.selectedPhoneModel;
    if (!this.writable || this.saving || this.unitsLoading || !row ||
        !this.phoneUnits.some(candidate => candidate.id === unit.id && candidate.imei === unit.imei)) return;
    this.clearPreview();
    this.preview = { unit: { ...unit, product: row.product }, locationId: this.locationId, imei: unit.imei };
  }

  changeAccessoryQuery(value: string) {
    if (this.saving) return;
    this.accessoryQuery = value;
    this.selectAccessory("");
  }

  searchAccessory() {
    if (this.saving || this.stockLoading || this.mode !== "accessory") return;
    const matches = this.filteredAccessories;
    if (matches.length === 1) this.selectAccessory(matches[0].product.id);
  }

  changeMode(mode: OutMode) {
    if (this.saving || this.mode === mode) return;
    this.mode = mode;
    this.changePhoneQuery("");
    this.changeAccessoryQuery("");
    return this.loadProductStock();
  }

  changeLocation(locationId: string) {
    if (this.saving || this.locationId === locationId) return;
    this.locationId = locationId;
    this.changePhoneQuery("");
    this.changeAccessoryQuery("");
    return this.loadProductStock();
  }

  selectAccessory(productId: string) {
    this.accessoryId = productId;
    this.quantity = 1;
    this.formError = "";
    this.success = "";
  }

  async loadProductStock() {
    const version = ++this.stockVersion;
    const locationId = this.selectedLocation?.id;
    const mode = this.mode;
    this.accessories = [];
    this.phoneModels = [];
    this.stockError = "";
    this.stockLoading = this.writable && !!locationId;
    if (!this.stockLoading) return;

    const products = new Map<string, SearchableProduct>();
    try {
      const limit = 1000;
      for (let page = 1; ; page++) {
        const result = await this.api.get<{ data: ProductStock[]; total: number }>("inventory", {
          locationId, page, limit,
        });
        if (version !== this.stockVersion) return;
        for (const row of result.data) {
          const { product } = row;
          if (product.serialized !== (mode === "phone") || row.available <= 0) continue;
          const code = normalizeSearch(product.code);
          const searchText = [
            code, code.replaceAll(" ", ""), product.name, product.model, product.color,
            product.ram, product.storage, product.brand?.name, product.category?.name,
          ].map(value => normalizeSearch(value ?? "")).join(" ");
          products.set(product.id, { ...row, searchText });
        }
        if (result.data.length < limit || page * limit >= result.total) break;
      }
      const sorted = [...products.values()].sort((a, b) =>
        a.product.name.localeCompare(b.product.name, "es") ||
        a.product.code.localeCompare(b.product.code, "es")
      );
      if (mode === "phone") this.phoneModels = sorted;
      else this.accessories = sorted;
    } catch (error) {
      if (version === this.stockVersion)
        this.stockError = this.errorMessage(error, "No se pudo consultar el stock de esta ubicación.");
    } finally {
      if (version === this.stockVersion) this.stockLoading = false;
    }
  }

  async lookup() {
    if (!this.writable || !this.canLookup) return;
    const locationId = this.locationId;
    const imei = this.imei;
    this.clearPreview();
    const version = this.lookupVersion;
    this.lookupLoading = true;
    try {
      const unit = await this.api.get<Unit>("stock-outs/lookup", { locationId, imei });
      if (version === this.lookupVersion) this.preview = { unit, locationId, imei };
    } catch (error) {
      if (version === this.lookupVersion)
        this.formError = this.errorMessage(error, "No se pudo buscar el celular.");
    } finally {
      if (version === this.lookupVersion) this.lookupLoading = false;
    }
  }

  async confirm() {
    const selection = this.selection;
    if (!this.writable || this.saving || !selection) return;

    this.saving = true;
    this.formError = "";
    try {
      const result = await this.api.post<{ number: string; balance: number }>("stock-outs", {
        locationId: this.locationId,
        ...selection,
        externalReference: this.externalReference.trim() || undefined,
      });
      this.clearPreview();
      this.accessoryQuery = "";
      this.selectAccessory("");
      const usedModel = !!this.selectedPhoneModel;
      this.phoneQuery = "";
      this.imei = "";
      this.resetPhoneModel();
      this.externalReference = "";
      this.success = `Salida ${result.number} registrada. Stock disponible: ${result.balance}.`;
      if (this.mode === "phone")
        (usedModel ? this.modelInput() : this.imeiInput())?.nativeElement.focus();
      void this.loadProductStock();
      void this.loadHistory(1);
    } catch (error) {
      this.clearPreview();
      if (this.mode === "accessory") {
        this.selectAccessory("");
        void this.loadProductStock();
      } else if (this.selectedPhoneModel) void this.loadPhoneUnits();
      this.formError = this.errorMessage(error, this.mode === "phone"
        ? "No se pudo confirmar la salida. Busca el IMEI para verificar su estado."
        : "No se pudo confirmar la salida. Revisa el stock y el historial antes de intentar de nuevo.");
    } finally {
      this.saving = false;
    }
  }

  async loadHistory(page = this.page) {
    const version = ++this.historyVersion;
    this.historyLoading = true;
    this.historyError = "";
    try {
      const result = await this.api.get<{ data: StockOut[]; total: number; page: number }>("stock-outs", {
        locationId: this.historyLocationId,
        page,
        limit: this.pageSize,
      });
      if (version !== this.historyVersion) return;
      this.history = result.data;
      this.total = result.total;
      this.page = result.page;
    } catch (error) {
      if (version === this.historyVersion) {
        this.history = [];
        this.total = 0;
        this.page = page;
        this.historyError = this.errorMessage(error, "No se pudo cargar el historial de salidas.");
      }
    } finally {
      if (version === this.historyVersion) this.historyLoading = false;
    }
  }

  private errorMessage(error: unknown, fallback: string) {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === "string")
      return error.error.message;
    return fallback;
  }
}
