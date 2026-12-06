import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Input, OnInit, Output, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { memoryLabel } from "../../../core/models/product-memory";
import { ApiService } from "../../../core/services/api.service";
import { AuthService } from "../../../core/services/auth.service";
import { UiService } from "../../../core/services/ui.service";
import { DialogDirective } from "../../directives/dialog.directive";
import { IconoComponent } from "../icono/icono.component";

interface Location {
  id: string;
  name: string;
  kind: string;
}

interface Product {
  id: string;
  name: string;
  code: string;
  model?: string;
  color?: string;
  storage?: string;
  ram?: string;
  serialized: boolean;
}

interface Stock {
  available: number;
  minStock?: number | null;
  product?: { minStock: number };
}

function normalize(value: string) {
  return value.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

@Component({
  selector: "app-registro-stock",
  standalone: true,
  imports: [CommonModule, FormsModule, DialogDirective, IconoComponent],
  templateUrl: "./registro-stock.component.html",
  styleUrl: "./registro-stock.component.scss",
})
export class RegistroStockComponent implements OnInit {
  @Input({ required: true }) module!: "stock-counts" | "replenishments";
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<void>();

  private api = inject(ApiService);
  private auth = inject(AuthService);
  private ui = inject(UiService);
  private products: Product[] = [];
  private stockRequest = 0;
  locations: Location[] = [];
  locationId = "";
  product?: Product;
  query = "";
  matches: Product[] = [];
  quantity: number | null = null;
  reason = "";
  imeiInput = "";
  imeis: string[] = [];
  zeroPhones = false;
  loading = true;
  loadingStock = false;
  stock?: Stock;
  missingStock = false;
  stockError = false;
  loadError = false;
  imeiError = "";
  error = "";
  saving = false;

  get isCount() {
    return this.module === "stock-counts";
  }

  get counted() {
    return this.isCount && this.product?.serialized ? this.imeis.length : this.quantity;
  }

  get difference() {
    return this.stock && this.counted !== null ? this.counted - this.stock.available : null;
  }

  get minimum() {
    return this.stock?.minStock ?? this.stock?.product?.minStock;
  }

  get validQuantity() {
    if (this.isCount && this.product?.serialized) {
      return !this.imeiInput.trim() && (this.imeis.length > 0 || this.zeroPhones);
    }
    const amount = this.quantity;
    return amount !== null && Number.isInteger(amount)
      && amount >= (this.isCount ? 0 : 1) && amount <= (this.isCount ? 100000 : 10000);
  }

  get canSave() {
    return !!this.locationId && !!this.product && this.validQuantity && this.reason.trim().length >= 5
      && !this.saving && (!this.isCount || (!this.loadingStock && !this.missingStock));
  }

  async ngOnInit() {
    this.quantity = this.isCount ? null : 1;
    await this.loadOptions();
  }

  async loadOptions() {
    this.loading = true;
    this.loadError = false;
    try {
      const { products, locations } = await this.api.get<{ products: Product[]; locations: Location[] }>("lookups");
      const user = this.auth.user();
      this.products = products;
      this.locations = locations.filter(location =>
        (user?.role === "GENERAL" || location.id === user?.locationId)
        && (location.kind === "STORE" || (this.isCount && location.kind === "WAREHOUSE"))
      );
      if (this.locations.length === 1) this.locationId = this.locations[0].id;
    } catch {
      this.loadError = true;
    } finally {
      this.loading = false;
    }
  }

  searchProducts(query: string) {
    this.query = query;
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    this.matches = terms.length ? this.products.filter(product => {
      const label = normalize([product.name, product.code, product.model, product.color, product.ram, product.storage].join(" "));
      return terms.every(term => label.includes(term));
    }).slice(0, 12) : [];
  }

  variant(product: Product) {
    return [product.color, product.storage ? memoryLabel(product) : ""].filter(Boolean).join(" · ");
  }

  selectProduct(product?: Product) {
    this.product = product;
    this.searchProducts("");
    this.resetCount();
    void this.loadStock();
  }

  changeLocation(id: string) {
    this.locationId = id;
    this.resetCount();
    void this.loadStock();
  }

  private resetCount() {
    this.error = "";
    if (!this.isCount) return;
    this.quantity = null;
    this.imeiInput = "";
    this.imeis = [];
    this.zeroPhones = false;
    this.imeiError = "";
  }

  async loadStock() {
    const request = ++this.stockRequest;
    this.stock = undefined;
    this.missingStock = false;
    this.stockError = false;
    this.loadingStock = false;
    if (!this.locationId || !this.product || !this.auth.can("inventory:read")) return;
    this.loadingStock = true;
    try {
      const { data } = await this.api.get<{ data: Stock[] }>("inventory", {
        locationId: this.locationId, productId: this.product.id, limit: 1,
      });
      if (request !== this.stockRequest) return;
      this.stock = data[0];
      this.missingStock = !this.stock;
    } catch {
      if (request === this.stockRequest) this.stockError = true;
    } finally {
      if (request === this.stockRequest) this.loadingStock = false;
    }
  }

  addImeis() {
    const entries = this.imeiInput.trim().split(/[\s,;]+/).filter(Boolean);
    if (!entries.length) return;
    if (entries.some(imei => !/^\d{15}$/.test(imei))) {
      this.imeiError = "Cada IMEI debe tener exactamente 15 dígitos.";
      return;
    }
    const combined = [...this.imeis, ...entries];
    if (new Set(combined).size !== combined.length) {
      this.imeiError = "Hay un IMEI repetido. Usa un solo IMEI por equipo.";
      return;
    }
    if (combined.length > 100000) {
      this.imeiError = "Puedes registrar hasta 100 000 unidades por conteo.";
      return;
    }
    this.imeis = combined;
    this.imeiInput = "";
    this.imeiError = "";
    this.zeroPhones = false;
  }

  removeImei(imei: string) {
    this.imeis = this.imeis.filter(value => value !== imei);
  }

  close() {
    if (!this.saving) this.closed.emit();
  }

  async submit() {
    if (!this.canSave || !this.product) return;
    this.saving = true;
    this.error = "";
    const common = { productId: this.product.id, locationId: this.locationId, reason: this.reason.trim() };
    try {
      await this.api.post(this.module, this.isCount
        ? { ...common, counted: this.counted, imeis: this.imeis }
        : { ...common, quantity: this.quantity });
      this.ui.notify(this.isCount ? "Conteo registrado. Pendiente de confirmación." : "Solicitud de reposición enviada al almacén.");
      this.saved.emit();
    } catch (error: any) {
      this.error = error?.error?.message || "No se pudo guardar. Revisa los datos e inténtalo de nuevo.";
    } finally {
      this.saving = false;
    }
  }
}
