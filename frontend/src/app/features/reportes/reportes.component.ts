import { Component, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { ApiService } from "../../core/services/api.service";
import { AuthService } from "../../core/services/auth.service";
import { UiService } from "../../core/services/ui.service";
import { IconoComponent } from "../../shared/components/icono/icono.component";
@Component({
  selector: "app-reports",
  standalone: true,
  imports: [CommonModule, FormsModule, IconoComponent],
  templateUrl: "./reportes.component.html",
  styleUrl: "./reportes.component.scss",
})
export class ReportesComponent {
  api = inject(ApiService);
  auth = inject(AuthService);
  ui = inject(UiService);
  type = "";
  private requestId = 0;
  month = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Lima", year: "numeric", month: "2-digit",
  }).format(new Date());
  from = "";
  to = "";
  locationId = "";
  productId = "";
  categoryId = "";
  brandId = "";
  userId = "";
  rows: any[] = [];
  keys: string[] = [];
  options: any = {};
  locations: any[] = [];
  busy = false;
  downloading = false;

  get monthlyKardex() {
    return this.type === "kardex-celulares";
  }

  get canConsult() {
    return !!this.type && (!this.monthlyKardex || !!this.month);
  }
  private reports = [
    ["inventory", "Inventario general", "boxes", "inventory"],
    ["store-stock", "Stock por tienda", "store", "inventory"],
    ["warehouse-stock", "Stock de almacén", "warehouse", "inventory"],
    ["low-stock", "Stock bajo", "triangle-alert", "inventory"],
    ["suppliers", "Proveedores", "truck", "suppliers"],
    ["transfers", "Transferencias", "arrow-left-right", "transfers"],
    ["movements", "Movimientos", "history", "inventory"],
    ["kardex-celulares", "Kardex de celulares", "smartphone", "inventory"],
  ].map(([id, label, icon, p]) => ({
    id,
    label,
    icon,
    permission: p + ":read",
  }));
  get availableReports() {
    return this.reports.filter((report) =>
      this.auth.can(report.permission) &&
      (report.id !== "warehouse-stock" || this.auth.can("warehouses:read")) &&
      (report.id !== "store-stock" || this.auth.can("stores:read")),
    );
  }

  private get isStockReport() {
    return ["inventory", "store-stock", "warehouse-stock", "low-stock"].includes(this.type);
  }

  get canChooseReportLocation() {
    return this.auth.user()?.role === "GENERAL" || this.isStockReport ||
      (this.auth.user()?.role === "WAREHOUSE" && this.type === "transfers");
  }

  get reportLocations() {
    const kind = this.type === "warehouse-stock" ? "WAREHOUSE" :
      this.type === "store-stock" ? "STORE" : undefined;
    const user = this.auth.user();
    return this.locations.filter(location =>
      (!kind || location.kind === kind) &&
      (this.canChooseReportLocation ? !this.isStockReport || user?.role === "GENERAL" ||
        user?.role === "WAREHOUSE" || location.kind === "STORE" : location.id === user?.locationId),
    );
  }

  constructor() {
    this.type = this.availableReports[0]?.id ?? "";
    void this.api
      .get("lookups")
      .then((r) => {
        this.options = r;
        this.locations = r.locations;
      })
      .catch((e) => this.ui.fail(e));
    void this.load();
  }
  params() {
    return {
      ...(this.monthlyKardex ? { month: this.month } : { from: this.from, to: this.to, userId: this.userId }),
      locationId: this.canChooseReportLocation
        ? this.locationId
        : this.auth.user()?.locationId ?? "",
      productId: this.productId,
      categoryId: this.categoryId,
      brandId: this.brandId,
    };
  }
  selectReport(type: string) {
    if (!this.availableReports.some((report) => report.id === type)) return;
    this.type = type;
    if (this.locationId &&
        !this.reportLocations.some((location) => location.id === this.locationId)) this.locationId = "";
    this.rows = [];
    this.keys = [];
    void this.load();
  }
  async load() {
    const requestId = ++this.requestId;
    if (!this.canConsult) {
      this.busy = false;
      return;
    }
    const type = this.type;
    this.busy = true;
    try {
      const r = await this.api.get("reports/" + type, this.params());
      if (requestId !== this.requestId) return;
      this.rows = r.data;
      this.keys = Object.keys(r.data[0] || {});
    } catch (e) {
      if (requestId !== this.requestId) return;
      this.rows = [];
      this.keys = [];
      this.ui.fail(e);
    } finally {
      if (requestId === this.requestId) this.busy = false;
    }
  }
  async download(format: string) {
    if (!this.canConsult || this.downloading) return;
    this.downloading = true;
    try {
      const params = Object.fromEntries(
        Object.entries({ ...this.params(), format }).filter(([, v]) => v),
      );
      await this.api.download(
        "reports/" + this.type,
        `fonno-${this.type}${this.monthlyKardex ? "-" + this.month : ""}.${format}`,
        params,
      );
    } catch (e) {
      this.ui.fail(e);
    } finally {
      this.downloading = false;
    }
  }
}
