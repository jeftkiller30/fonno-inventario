import { ResourcesService } from "../../core/services/resources.service";
import { inventoryNavigation } from "../../core/models/inventory-navigation";

import { Directive, OnDestroy, OnInit, inject } from "@angular/core";

import { FormBuilder } from "@angular/forms";

import { ActivatedRoute } from "@angular/router";

import { Subscription } from "rxjs";

import { ApiService } from "../../core/services/api.service";

import { AuthService } from "../../core/services/auth.service";

import { UiService } from "../../core/services/ui.service";

import {
  ModuleConfig,
  modules,
  valueAt,
  statusLabels,
} from "../../core/models/catalog.config";

@Directive()
export abstract class RecordsPage implements OnInit, OnDestroy {
  resources = inject(ResourcesService);

  api = inject(ApiService);

  auth = inject(AuthService);

  ui = inject(UiService);

  route = inject(ActivatedRoute);

  fb = inject(FormBuilder);

  module = "products";

  config: ModuleConfig = modules["products"];

  rows: any[] = [];

  total = 0;

  page = 1;

  limit = 20;

  loading = false;

  error = "";

  search = "";

  locationId = "";

  status = "";

  categoryId = "";

  brandId = "";

  from = "";

  to = "";

  sort = "createdAt";

  order = "desc";

  options: any = { locations: [], categories: [], brands: [] };

  editor = false;
  productKind: "cellphone" | "accessory" = "cellphone";

  operation = false;

  record: any;

  selected: any;

  history: any[] = [];

  historyTitle = "";

  related: any[] = [];

  actionRecord: any;

  actionName = "";

  actionLabel = "";

  actionBusy = false;

  permissions: any[] = [];

  selectedPermissions: string[] = [];
  permissionsLoaded = false;
  private permissionRequestId = 0;

  subscriptions = new Subscription();

  labels = statusLabels;

  at = valueAt;

  requestId = 0;

  minimumValue = 0;

  replacementImei = "";

  actionForm = this.fb.nonNullable.group({
    status: "IN_REVIEW",

    resolution: "",

    restock: false,
  });

  get writable() {
    return this.auth.can(this.module + ":write");
  }

  get canCreate() {
    return (
      this.writable &&
      (!!this.config.fields || this.config.operation) &&
      !["stores", "settings"].includes(this.module) &&
      !(this.module === "replenishments" && this.auth.user()?.role === "WAREHOUSE")
    );
  }

  get requiresActionReason() {
    return ["discrepancy", "resolve-difference"].includes(this.actionName) || this.module === "replenishments";
  }

  get canConfirmAction() {
    return !!this.actionRecord && !this.actionBusy &&
      (this.actionName !== "permissions" || this.permissionsLoaded) &&
      (!this.requiresActionReason || this.actionForm.controls.resolution.value.trim().length >= 5);
  }

  get pages() {
    return Math.max(1, Math.ceil(this.total / this.limit));
  }

  get locationOptions() {
    return this.options.locations.filter((l: any) => this.canReadLocation(l.id, l.kind));
  }

  canReadLocation(id: string, kind?: string) {
    const role = this.auth.user()?.role;
    if (this.module === "inventory") return this.canAt(id) || role === "WAREHOUSE" || kind === "STORE";
    if (this.module === "transfers" || this.module === "product-units") return this.canTransferAt(id);
    return this.canAt(id);
  }

  get statuses() {
    return (
      (
        {
          "product-units": [
            "AVAILABLE",

            "RESERVED",

            "TRANSFERRED",

            "SOLD",

            "RETURNED",

            "WARRANTY",

            "DEFECTIVE",
          ],


          sales: ["PAID"],

          transfers: ["REQUESTED", "PENDING", "SENT", "RECEIVED", "REJECTED", "CANCELLED"],

          reservations: ["ACTIVE", "EXPIRED", "CANCELLED", "CONVERTED"],

          returns: [
            "REGISTERED",

            "IN_REVIEW",

            "APPROVED",

            "REJECTED",

            "FINALIZED",
          ],

          warranties: [
            "REGISTERED",

            "IN_REVIEW",

            "APPROVED",

            "REJECTED",

            "FINALIZED",
          ],
        } as any
      )[this.module] || []
    );
  }

  get groupedNav() {
    if (["products", "categories", "brands"].includes(this.module))
      return [
        ["products", "Productos"],

        ["categories", "Categorías"],

        ["brands", "Marcas"],
      ];

    if (
      ["inventory", "product-units", "movements", "warehouses"].includes(
        this.module,
      )
    )
      return inventoryNavigation
        .filter(([, , permission]) => this.auth.can(permission))
        .map(([path, label]) => [path, label]);

    if (["users", "roles"].includes(this.module))
      return [
        ["users", "Usuarios"],

        ["roles", "Roles y permisos"],
      ];

    if (["sales", "payments"].includes(this.module))
      return [
        ["sales", "Ventas"],

        ["payments", "Pagos"],
      ];

    return [];
  }

  private refreshTimer?: ReturnType<typeof setInterval>;

  ngOnInit() {
    this.refreshTimer = setInterval(() => {
      if (
        ["inventory", "product-units"].includes(this.module) &&
        !this.editor &&
        !this.operation &&
        !this.actionRecord &&
        !document.hidden
      )
        void this.load();
    }, 15000);

    this.subscriptions.add(
      this.route.data.subscribe((d) => {
        this.module = d["module"];

        this.config = modules[this.module];

        this.page = 1;

        this.status = "";

        this.locationId = "";

        this.categoryId = "";

        this.brandId = "";

        this.selected = null;

        this.editor = false;

        this.operation = false;

        void this.load();
      }),
    );

    this.subscriptions.add(
      this.route.queryParams.subscribe((q) => {
        this.search = q["search"] || "";

        const locationId = q["locationId"];
        const kind = this.options.locations.find((l: any) => l.id === locationId)?.kind;
        this.locationId = locationId && this.canReadLocation(locationId, kind) ? locationId : "";

        this.page = 1;

        void this.load();

        if (q["new"] === "true" && this.canCreate) this.newRecord();
      }),
    );

    void this.api

      .get("lookups")

      .then((r) => (this.options = r))

      .catch((e) => this.ui.fail(e));
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();

    clearInterval(this.refreshTimer);
  }

  async load() {
    const id = ++this.requestId;

    this.loading = true;

    this.error = "";

    try {
      const r = await this.resources.for(this.module).list({
        page: this.page,

        limit: this.limit,

        search: this.search,

        locationId: this.locationId,

        status: this.status,
        active: this.module === "products" ? this.status || "true" : undefined,

        categoryId: this.categoryId,

        brandId: this.brandId,

        from: this.from,

        to: this.to,

        sort:
          this.sort === "createdAt" &&
          ["roles", "inventory", "settings"].includes(this.module)
            ? undefined
            : this.sort,

        order: this.order,
      });

      if (id !== this.requestId) return;

      this.rows = r.data;

      this.total = r.total;
    } catch (e: any) {
      if (id === this.requestId)
        this.error = e?.error?.message || "No se pudo cargar la lista.";
    } finally {
      if (id === this.requestId) this.loading = false;
    }
  }

  filter() {
    this.page = 1;

    void this.load();
  }

  changePage(n: number) {
    this.page = n;

    void this.load();
  }

  newRecord() {
    if (!this.canCreate) return;
    this.record = null;

    if (this.config.operation) this.operation = true;
    else this.editor = true;
  }

  edit(r: any) {
    if (!this.writable) return;
    this.record = r;

    this.editor = true;
  }

  saved() {
    this.editor = false;

    this.operation = false;

    this.selected = null;

    void this.load();
  }

  closeDetail() {
    this.selected = null;
  }

  async view(r: any) {
    this.selected = r;

    this.history = [];

    this.related = [];

    this.historyTitle = "";

    try {
      if (["stores", "warehouses"].includes(this.module) && this.auth.can("inventory:read")) {
        this.historyTitle = "Stock de esta ubicación";

        const history = (
          await this.api.get("inventory", { locationId: r.id, limit: 1000 })
        ).data;
        if (this.selected === r) this.history = history;
      }
    } catch (e) {
      this.ui.fail(e);
    }
  }

  canAt(locationId: string) {
    return (
      this.auth.user()?.role === "GENERAL" ||
      (!!locationId && this.auth.user()?.locationId === locationId)
    );
  }

  canTransferAt(locationId: string) {
    return this.auth.user()?.role === "WAREHOUSE" || this.canAt(locationId);
  }

  actions(r: any): { name: string; label: string }[] {
    const actions: { name: string; label: string }[] = [];

    if (this.module === "transfers") {
      if (this.writable && this.canTransferAt(r.originId)) {
        if (r.status === "REQUESTED")
          actions.push(
            { name: "prepare-request", label: "Preparar envío" },
            { name: "decline-request", label: "Rechazar solicitud" },
          );
        if (r.status === "PENDING")
          actions.push({ name: "send", label: "Enviar" });

        if (["PENDING", "SENT"].includes(r.status))
          actions.push({ name: "cancel", label: "Cancelar" });
      }

      if (
        this.auth.can("transfers:receive") &&
        this.canTransferAt(r.destinationId) &&
        r.status === "SENT"
      ) {
        if (!r.discrepancy || r.discrepancyResolved)
          actions.push({ name: "receive", label: "Recibir" });
        actions.push({ name: "reject", label: "Rechazar" });
      }
    }

    if (
      this.module === "reservations" &&
      this.writable &&
      r.status === "ACTIVE"
    )
      actions.push({ name: "cancel", label: "Cancelar" });

    if (
      ["returns", "warranties"].includes(this.module) &&
      this.writable &&
      !["FINALIZED", "REJECTED"].includes(r.status)
    )
      actions.push({ name: "resolve", label: "Resolver" });

    if (this.module === "roles" && this.writable && r.code !== "GENERAL")
      actions.push({ name: "permissions", label: "Permisos" });

    if (this.module === "inventory" && this.writable && this.auth.user()?.role === "GENERAL")
      actions.push({ name: "minimum", label: "Configurar mínimo" });

    if (
      ["replenishments", "discount-requests"].includes(this.module) &&
      r.status === "PENDING" &&
      this.writable &&
      (this.auth.user()?.role === "GENERAL" ||
        (this.module === "replenishments" &&
          this.auth.user()?.role === "WAREHOUSE"))
    )
      actions.push(
        { name: "approve", label: "Aprobar" },
        { name: "reject", label: "Rechazar" },
      );

    if (
      this.module === "stock-counts" &&
      r.status === "PENDING" &&
      this.writable
    )
      actions.push({ name: "confirm", label: "Confirmar ajuste" });

    if (this.module === "transfers" && r.status === "SENT") {
      if (this.auth.can("transfers:receive") && this.canTransferAt(r.destinationId))
        actions.push({ name: "discrepancy", label: "Reportar diferencia" });

      if (this.writable && this.canTransferAt(r.originId) && r.discrepancy && !r.discrepancyResolved)
        actions.push({
          name: "resolve-difference",
          label: "Resolver diferencia",
        });
    }

    return actions;
  }

  async action(r: any, name: string, label: string) {
    const request = ++this.permissionRequestId;
    this.actionRecord = r;

    this.minimumValue = r.minStock ?? r.product?.minStock ?? 0;

    this.replacementImei = "";

    this.actionName = name;

    this.actionLabel = label;

    this.actionForm.reset({
      status:
        r.status === "APPROVED"
          ? "FINALIZED"
          : r.status === "IN_REVIEW"
            ? "APPROVED"
            : "IN_REVIEW",

      resolution: "",

      restock: false,
    });

    if (name === "permissions") {
      this.permissionsLoaded = false;
      this.permissions = [];
      this.selectedPermissions = [];
      try {
        const permissions = await this.api.get<{ id: string; code: string }[]>(
          "permissions",
          { roleId: r.id },
        );
        if (request !== this.permissionRequestId || this.actionRecord !== r) return;
        const allowed = new Set(permissions.map(p => p.id));
        this.permissions = permissions;
        this.selectedPermissions = (r.permissions || [])
          .map((p: any) => p.permissionId)
          .filter((id: string) => allowed.has(id));
        this.permissionsLoaded = true;
      } catch (e) {
        if (request === this.permissionRequestId && this.actionRecord === r)
          this.ui.fail(e);
      }
    }
  }

  togglePermission(id: string) {
    this.selectedPermissions = this.selectedPermissions.includes(id)
      ? this.selectedPermissions.filter((x) => x !== id)
      : [...this.selectedPermissions, id];
  }

  get isClassificationCatalog() {
    return this.module === "categories" || this.module === "brands";
  }

  async confirmAction() {
    if (!this.canConfirmAction) return;
    this.actionBusy = true;

    try {
      let body: any = {};

      if (this.actionName === "resolve")
        body = {
          ...this.actionForm.getRawValue(),
          ...(this.replacementImei
            ? { replacementImei: this.replacementImei }
            : {}),
        };

      if (
        ["discrepancy", "resolve-difference", "approve", "reject"].includes(
          this.actionName,
        )
      )
        body = { resolution: this.actionForm.value.resolution };

      if (this.actionName === "minimum")
        await this.api.put("inventory/" + this.actionRecord.id + "/minimum", {
          minStock: Number(this.minimumValue),
        });
      else if (this.actionName === "delete")
        await this.api.delete(this.module + "/" + this.actionRecord.id);
      else if (this.actionName === "deactivate")
        await this.api.put(this.module + "/" + this.actionRecord.id, {
          active: false,
        });
      else if (this.actionName === "permissions")
        await this.api.put("roles/" + this.actionRecord.id + "/permissions", {
          permissionIds: this.selectedPermissions,
        });
      else
        await this.api.post(
          this.module + "/" + this.actionRecord.id + "/" + this.actionName,

          body,
        );

      this.ui.notify("Operación completada.");

      this.actionRecord = null;
      this.closeDetail();

      if (this.actionName === "delete" && this.rows.length === 1 && this.page > 1)
        this.page--;

      void this.load();
    } catch (e) {
      this.ui.fail(e);
    } finally {
      this.actionBusy = false;
    }
  }

  async receipt() {
    try {
      await this.api.download(
        "sales/" + this.selected.id + "/receipt",
        "venta-" + this.selected.number + ".pdf",
        {},
      );
    } catch (e) {
      this.ui.fail(e);
    }
  }
  stringify(data: any) {
    return JSON.stringify(data, null, 2);
  }
}
