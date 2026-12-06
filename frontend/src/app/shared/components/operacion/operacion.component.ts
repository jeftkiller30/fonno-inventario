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
import { CommonModule } from "@angular/common";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { ApiService } from "../../../core/services/api.service";
import { AuthService } from "../../../core/services/auth.service";
import { UiService } from "../../../core/services/ui.service";
import { CartLine, validateLine } from "../../../core/models/cart";
import { IconoComponent } from "../icono/icono.component";
import { storeBranding } from "../../../core/models/store-branding";
import { memoryLabel } from "../../../core/models/product-memory";
import { cachedPhotos } from "../editor/phone-catalog";

interface TransferUnit {
  id: string;
  productId: string;
  imei: string;
  imei2?: string;
}

interface OriginStock {
  available: number | null;
  product: {
    id: string;
    name: string;
    code: string;
    brandId: string;
    model: string;
    color?: string;
    ram?: string;
    storage?: string;
    image?: string;
    serialized: boolean;
    brand?: { name: string };
  };
}

export interface TransferRequest {
  id: string;
  number: string;
  originId: string;
  destinationId: string;
  notes?: string;
  details: { quantity: number; product: OriginStock["product"] }[];
}

@Component({
  selector: "app-operation",
  standalone: true,
  imports: [DialogDirective, CommonModule, ReactiveFormsModule, IconoComponent],
  templateUrl: "./operacion.component.html",
  styleUrl: "./operacion.component.scss",
})
export class OperacionComponent implements OnInit {
  @Input() module = "";
  @Input() requesting = false;
  @Input() transferRequest?: TransferRequest;
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<void>();
  resources = inject(ResourcesService);
  api = inject(ApiService);
  auth = inject(AuthService);
  ui = inject(UiService);
  fb = inject(FormBuilder);
  busy = false;
  options: any = { products: [], locations: [], suppliers: [] };
  lines: CartLine[] = [];
  selectedUnits: string[] = [];
  units: TransferUnit[] = [];
  originId = "";
  stock: OriginStock[] = [];
  stockLoading = false;
  stockError = "";
  unitsLoading = false;
  scanning = false;
  productQuery = "";
  imeiQuery = "";
  transferError = "";
  editingId = "";
  private selectionRequest = 0;
  private stockRequest = 0;
  private scanRequest = 0;
  private knownUnits = new Map<string, TransferUnit>();
  storeBranding = storeBranding;
  memoryLabel = memoryLabel;
  failedPhotos = new Set<string>();
  form = this.fb.nonNullable.group({
    locationId: "",
    destinationId: "",
    notes: "",
  });
  lineForm = this.fb.nonNullable.group({
    productId: ["", Validators.required],
    quantity: [1, [Validators.required, Validators.min(1)]],
  });
  get sourceLocations() {
    const user = this.auth.user();
    return this.options.locations.filter(
      (l: any) =>
        (l.kind === "STORE" || l.kind === "WAREHOUSE") &&
        (this.requesting
          ? l.id !== user?.locationId && (this.options.defaults?.allowStoreTransfers !== false || l.kind === "WAREHOUSE")
          : user?.role === "GENERAL" || user?.role === "WAREHOUSE" || l.id === user?.locationId),
    );
  }
  get destinationLocations() {
    const user = this.auth.user();
    return this.options.locations.filter(
      (l: any) => l.id !== this.originId && (l.kind === "STORE" || l.kind === "WAREHOUSE")
        && (!this.requesting || (l.kind === "STORE" && (user?.role === "GENERAL" || l.id === user?.locationId)))
        && (this.options.defaults?.allowStoreTransfers !== false
          || this.location(this.originId)?.kind !== "STORE" || l.kind !== "STORE"),
    );
  }
  get storeTransfersDisabled() {
    return this.options.defaults?.allowStoreTransfers === false &&
      (this.requesting || this.location(this.originId)?.kind === "STORE");
  }
  location(id: string | undefined) {
    return this.options.locations.find((l: any) => l.id === id);
  }
  get selectedStock() {
    return this.stock.find(
      (row) => row.product.id === this.lineForm.value.productId,
    );
  }
  get totalUnits() {
    return this.lines.reduce((total, line) => total + line.quantity, 0);
  }
  get productResults() {
    const terms = this.productQuery.trim().toLocaleLowerCase("es").split(/\s+/);
    return this.stock.filter(({ product }) => {
      if (this.transferRequest && (!product.serialized || !this.lines.some(line => line.productId === product.id))) return false;
      const text = [
        product.code,
        product.name,
        product.model,
        product.brand?.name,
        product.color,
      ]
        .join(" ")
        .toLocaleLowerCase("es");
      return terms.every((term) => text.includes(term));
    });
  }
  get shownUnits(): TransferUnit[] {
    const query = this.imeiQuery.trim();
    return this.units.filter(
      (unit) => unit.imei.includes(query) || unit.imei2?.includes(query),
    );
  }
  transferPhoto(image?: string) {
    if (!image) return "";
    return (
      [cachedPhotos.get(image), image].find(
        (url) => url && !this.failedPhotos.has(url),
      ) || ""
    );
  }
  unit(id: string) {
    return this.knownUnits.get(id);
  }
  validImei(value: string) {
    return /^\d{15}$/.test(value.trim());
  }
  get transferReady() {
    const { locationId, destinationId } = this.form.value;
    return (
      !!locationId &&
      !!destinationId &&
      locationId !== destinationId &&
      this.sourceLocations.some((l: any) => l.id === locationId) &&
      this.destinationLocations.some((l: any) => l.id === destinationId) &&
      !!this.lines.length &&
      !this.unavailableRequestLine &&
      (!this.transferRequest || this.lines.every(line => !line.serialized || line.unitIds.length === line.quantity)) &&
      !this.selectedStock &&
      !this.stockLoading &&
      !this.stockError &&
      !this.scanning
    );
  }
  get unavailableRequestLine() {
    if (!this.transferRequest || this.stockLoading || this.stockError) return undefined;
    return this.lines.find(line =>
      (this.stock.find(row => row.product.id === line.productId)?.available ?? 0) < line.quantity,
    );
  }
  async ngOnInit() {
    try {
      this.options = await this.api.get("lookups");
      if (this.transferRequest) {
        await this.changeOrigin(this.transferRequest.originId);
        this.form.patchValue({ destinationId: this.transferRequest.destinationId });
        this.lines = this.transferRequest.details.map(({ product, quantity }) => ({
          productId: product.id, name: product.name, serialized: product.serialized, quantity, price: 0, unitIds: [],
        }));
        return;
      }
      if (this.requesting && this.auth.user()?.role !== "GENERAL") {
        this.form.patchValue({ destinationId: this.auth.user()?.locationId ?? "" });
      }
      if (this.sourceLocations.length === 1) {
        const id = this.sourceLocations[0].id;
        if (this.module === "transfers") await this.changeOrigin(id);
        else this.form.patchValue({ locationId: id });
      }
    } catch (e) {
      this.ui.fail(e);
    }
  }
  async changeOrigin(id: string) {
    if (id && !this.sourceLocations.some((l: any) => l.id === id)) {
      this.form.controls.locationId.setValue(this.originId);
      return;
    }
    if (id === this.originId) return;
    if (this.lines.length || this.selectedStock) {
      if (
        !window.confirm(
          "Cambiar el origen quitará los productos seleccionados. ¿Continuar?",
        )
      ) {
        this.form.controls.locationId.setValue(this.originId);
        return;
      }
    }
    this.originId = id;
    this.form.controls.locationId.setValue(id);
    if (this.form.value.destinationId && !this.destinationLocations.some((location: any) => location.id === this.form.value.destinationId))
      this.form.controls.destinationId.reset();
    this.lines = [];
    this.productQuery = "";
    this.knownUnits.clear();
    this.clearTransferSelection();
    await this.loadStock();
  }

  private async allPages<T>(
    path: string,
    filters: Record<string, string>,
    isCurrent: () => boolean,
  ) {
    const rows: T[] = [];
    for (let page = 1; isCurrent(); page++) {
      const result = await this.api.get(path, {
        ...filters,
        limit: 1000,
        page,
      });
      rows.push(...result.data);
      if (
        !result.data.length ||
        rows.length >= result.total ||
        result.data.length < 1000
      )
        break;
    }
    return rows;
  }

  async loadStock() {
    const request = ++this.stockRequest;
    const current = () => request === this.stockRequest;
    this.stock = [];
    this.stockError = "";
    this.stockLoading = !!this.originId;
    if (!this.originId) return;
    if (this.requesting) {
      this.stock = this.options.products.map((product: OriginStock["product"]) => ({ product, available: null }));
      this.stockLoading = false;
      return;
    }
    try {
      const rows = await this.allPages<OriginStock>(
        "inventory",
        { locationId: this.originId },
        current,
      );
      if (current())
        this.stock = rows.sort((a, b) =>
          a.product.name.localeCompare(b.product.name, "es"),
        );
    } catch {
      if (current()) this.stockError = "No se pudo cargar el stock del origen.";
    } finally {
      if (current()) this.stockLoading = false;
    }
  }

  clearTransferSelection() {
    ++this.selectionRequest;
    ++this.scanRequest;
    this.scanning = false;
    this.unitsLoading = false;
    this.units = [];
    this.selectedUnits = [];
    this.editingId = "";
    this.imeiQuery = "";
    this.transferError = "";
    this.lineForm.reset();
  }

  async selectTransferProduct(row: OriginStock) {
    const existing = this.lines.find(
      (line) => line.productId === row.product.id,
    );
    this.clearTransferSelection();
    const request = this.selectionRequest;
    const current = () => request === this.selectionRequest;
    this.lineForm.patchValue({
      productId: row.product.id,
      quantity: existing?.quantity ?? 1,
    });
    if (existing) this.editingId = existing.productId;
    if (!row.product.serialized || this.requesting) return;
    this.unitsLoading = true;
    try {
      const units = await this.allPages<TransferUnit>(
        "product-units",
        {
          productId: row.product.id,
          locationId: this.originId,
          status: "AVAILABLE",
        },
        current,
      );
      if (!current()) return;
      this.units = units;
      for (const unit of units) this.knownUnits.set(unit.id, unit);
      this.selectedUnits =
        existing?.unitIds.filter((id) =>
          units.some((unit) => unit.id === id),
        ) ?? [];
      if (existing && this.selectedUnits.length < existing.unitIds.length)
        this.transferError =
          "Algunos equipos ya no están disponibles. Revisa la selección.";
    } catch {
      if (current())
        this.transferError =
          "No se pudieron cargar los IMEI. Vuelve a seleccionar el producto.";
    } finally {
      if (current()) this.unitsLoading = false;
    }
  }

  async scanImei(value: string) {
    const imei = value.trim();
    if (
      this.requesting ||
      !this.validImei(imei) ||
      !this.originId ||
      this.scanning ||
      this.unitsLoading
    )
      return;
    const request = ++this.scanRequest;
    this.scanning = true;
    this.transferError = "";
    try {
      const result = await this.api.get("product-units", {
        locationId: this.originId,
        status: "AVAILABLE",
        search: imei,
      });
      if (request !== this.scanRequest) return;
      const unit = result.data.find(
        (u: TransferUnit) => u.imei === imei || u.imei2 === imei,
      );
      const row =
        unit && this.stock.find((r) => r.product.id === unit.productId);
      if (!row || (row.available ?? 0) < 1) {
        this.transferError = "Ese IMEI no está disponible en el origen.";
        return;
      }
      if (this.transferRequest && !this.lines.some(line => line.productId === row.product.id)) {
        this.transferError = "Ese equipo no corresponde a los productos solicitados.";
        return;
      }
      if (
        this.selectedStock &&
        this.selectedStock.product.id !== unit.productId
      ) {
        this.transferError =
          "Guarda o cancela la selección actual antes de escanear otro modelo.";
        return;
      }
      if (
        this.selectedUnits.includes(unit.id) ||
        this.lines.some(
          (line) =>
            line.productId !== this.editingId && line.unitIds.includes(unit.id),
        )
      ) {
        this.transferError = "Este equipo ya está agregado.";
        return;
      }
      if (!this.selectedStock) {
        const selection = this.selectionRequest + 1;
        await this.selectTransferProduct(row);
        if (selection !== this.selectionRequest) return;
      }
      if (this.units.some((u) => u.id === unit.id)) {
        this.toggleUnit(unit.id);
        this.productQuery = "";
        this.imeiQuery = "";
      } else if (!this.transferError) {
        this.transferError = "Ese IMEI ya no está disponible en el origen.";
      }
    } catch {
      if (request === this.scanRequest)
        this.transferError = "No se pudo buscar el IMEI. Intenta otra vez.";
    } finally {
      if (request === this.scanRequest) this.scanning = false;
    }
  }

  saveTransferLine() {
    const row = this.selectedStock;
    if (!row || this.unitsLoading || this.scanning) return;
    const { product, available } = row;
    const selectUnits = product.serialized && !this.requesting;
    const quantity = selectUnits
      ? this.selectedUnits.length
      : Number(this.lineForm.value.quantity);
    const line: CartLine = {
      productId: product.id,
      name: product.name,
      serialized: product.serialized,
      quantity,
      price: 0,
      unitIds: [...this.selectedUnits],
    };
    this.transferError =
      selectUnits && !quantity
        ? "Selecciona o escanea al menos un equipo."
        : validateLine({ ...line, serialized: selectUnits });
    if (!this.transferError && this.transferRequest && quantity !== this.lineForm.value.quantity)
      this.transferError = `Selecciona exactamente ${this.lineForm.value.quantity} equipos para atender la solicitud.`;
    if (!this.transferError && available !== null && quantity > available)
      this.transferError = `Solo hay ${available} unidades disponibles en el origen.`;
    if (!this.transferError && quantity > (product.serialized ? 1000 : 10000))
      this.transferError = product.serialized
        ? "Puedes transferir hasta 1000 equipos por producto."
        : "La cantidad máxima es 10 000.";
    if (!this.transferError && !this.editingId && this.lines.length >= 100)
      this.transferError = "Puedes agregar hasta 100 productos.";
    if (this.transferError) return;
    this.lines = this.editingId
      ? this.lines.map((item) =>
          item.productId === this.editingId ? line : item,
        )
      : [...this.lines, line];
    this.clearTransferSelection();
    this.productQuery = "";
  }
  editTransferLine(id: string) {
    const row = this.stock.find((item) => item.product.id === id);
    if (!row) return;
    void this.selectTransferProduct(row);
    document
      .getElementById("transfer-products")
      ?.scrollIntoView({ block: "nearest" });
  }
  removeTransferLine(id: string) {
    if (this.transferRequest) return;
    this.lines = this.lines.filter((line) => line.productId !== id);
    if (this.editingId === id) this.clearTransferSelection();
  }
  toggleUnit(id: string) {
    this.selectedUnits = this.selectedUnits.includes(id)
      ? this.selectedUnits.filter((x) => x !== id)
      : [...this.selectedUnits, id];
  }
  close() {
    if (!this.busy) this.closed.emit();
  }
  async submit() {
    if (this.busy || (this.module === "transfers" && !this.transferReady))
      return;
    this.busy = true;
    try {
      if (this.module !== "transfers")
        throw new Error("Operación no disponible.");
      if (!this.lines.length) throw new Error("Agregue al menos un producto.");
      const b = this.form.getRawValue();
      const lines = this.lines.map((l) => ({
        productId: l.productId,
        quantity: l.quantity,
        unitIds: l.unitIds,
      }));
      if (this.requesting) {
        await this.api.post("transfers/request", {
          originId: b.locationId, destinationId: b.destinationId, notes: b.notes,
          lines: lines.map(({ productId, quantity }) => ({ productId, quantity })),
        });
        this.ui.notify("Solicitud enviada a la ubicación de origen.");
      } else if (this.transferRequest) {
        await this.resources.for(this.module).action(this.transferRequest.id, "send", { lines });
        this.ui.notify("Traslado enviado. El destino puede confirmar la recepción.");
      } else {
        await this.resources.for(this.module).create({
          originId: b.locationId, destinationId: b.destinationId, notes: b.notes, lines,
        });
        this.ui.notify("Transferencia creada. Ya puedes enviarla desde la lista.");
      }
      this.saved.emit();
    } catch (e) {
      this.ui.fail(e);
    } finally {
      this.busy = false;
    }
  }
}
