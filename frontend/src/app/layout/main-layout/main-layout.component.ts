import { SidebarComponent } from "../sidebar/sidebar.component";

import { HeaderComponent } from "../header/header.component";

import { Component, DestroyRef, inject } from "@angular/core";

import { Router, RouterOutlet } from "@angular/router";

import { AuthService } from "../../core/services/auth.service";

import { ApiService } from "../../core/services/api.service";
import type { InventoryNotification } from "../../core/models/notification";

interface NotificationPage {
  data: InventoryNotification[];
  total: number;
}

@Component({
  selector: "app-layout",

  standalone: true,

  imports: [RouterOutlet, SidebarComponent, HeaderComponent],

  templateUrl: "./main-layout.component.html",

  styleUrl: "./main-layout.component.scss",
})
export class MainLayoutComponent {
  auth = inject(AuthService);

  api = inject(ApiService);

  router = inject(Router);

  collapsed = window.innerWidth < 1000;

  query = "";

  profile = false;

  notificationsOpen = false;

  notifications: NotificationPage["data"] = [];
  unreadNotifications = 0;
  notificationRing = 0;
  private refreshingNotifications = false;
  private latestNotificationId?: string;

  company: any = {};

  constructor() {
    void this.api

      .get("company")

      .then((c) => (this.company = c))

      .catch(() => {});

    void this.refreshNotifications();
    const interval = window.setInterval(
      () => void this.refreshNotifications(),
      30000,
    );
    inject(DestroyRef).onDestroy(() => window.clearInterval(interval));
  }

  menu = [
    ["dashboard", "Dashboard", "layout-dashboard"],

    ["products", "Productos", "smartphone"],

    ["inventory", "Inventario", "boxes"],

    ["warehouses", "Almacén Central", "warehouse"],

    ["stores", "Tiendas", "store"],

    ["suppliers", "Proveedores", "truck"],


    ["transfers", "Transferencias", "arrow-left-right"],

    ["replenishments", "Reposiciones", "package-plus"],

    ["stock-counts", "Conteos de stock", "clipboard-check"],

    ["reports", "Reportes", "chart-no-axes-combined"],

    ["users", "Usuarios", "users"],

    ["audit", "Auditoría", "history"],

    ["settings", "Configuración", "settings"],
  ].map(([path, label, icon]) => ({
    path: "/" + path,

    label,

    icon,

    permission: path + ":read",
  }));

  closeMobile() {
    if (window.innerWidth < 1000) this.collapsed = true;
  }

  search() {
    const search = this.query.trim();
    if (!search) return;
    const canSearchStock = this.auth.can("inventory:read");
    const canSearchUnits = this.auth.can("product-units:read");
    const useUnits = canSearchUnits && (!canSearchStock || /^\d{8,15}$/.test(search));
    if (!useUnits && !canSearchStock) return;
    void this.router.navigate(
      [useUnits ? "/product-units" : "/inventory"],

      { queryParams: { search } },
    );
  }

  async openNotifications() {
    if (!this.auth.can("notifications:read")) return;
    this.notificationsOpen = !this.notificationsOpen;
    if (this.notificationsOpen) {
      this.markNotificationsSeen();
      await this.refreshNotifications();
    }
  }

  private get notificationStorageKey() {
    return `fonno-notifications-seen:${this.auth.user()?.id}`;
  }

  private markNotificationsSeen() {
    const latest = this.notifications[0];
    if (latest)
      localStorage.setItem(this.notificationStorageKey, latest.createdAt);
    this.unreadNotifications = 0;
  }

  private async refreshNotifications() {
    if (this.refreshingNotifications || !this.auth.can("notifications:read"))
      return;
    this.refreshingNotifications = true;
    try {
      const page = await this.api.get<NotificationPage>("notifications", {
        limit: 8,
      });
      const seen = localStorage.getItem(this.notificationStorageKey);
      let unread = seen ? 0 : page.total;
      if (
        seen &&
        page.data[0] &&
        Date.parse(page.data[0].createdAt) > Date.parse(seen)
      ) {
        const newer = await this.api.get<NotificationPage>("notifications", {
          limit: 1,
          after: seen,
        });
        if (seen === localStorage.getItem(this.notificationStorageKey))
          unread = newer.total;
      }
      const latest = page.data[0]?.id;
      this.notifications = page.data;
      if (this.notificationsOpen) {
        this.markNotificationsSeen();
      } else {
        this.unreadNotifications = unread;
        if (this.latestNotificationId !== latest && unread > 0)
          this.notificationRing++;
      }
      this.latestNotificationId = latest;
    } catch {
      // Keep the last successful count when the connection is interrupted.
    } finally {
      this.refreshingNotifications = false;
    }
  }
}
