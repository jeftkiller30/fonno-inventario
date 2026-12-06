import { Injectable, inject, signal } from "@angular/core";

import { Router } from "@angular/router";

import { ApiService } from "./api.service";

export interface User {
  id: string;

  name: string;

  surname: string;

  email: string;

  username: string;

  role: string;

  roleName: string;

  locationId: string | null;

  permissions: string[];
}

const adminOnlyModules = new Set(["users", "roles", "audit", "settings"]);
const adminOnlyPermissions = new Set(["stores:write", "inventory:write"]);

@Injectable({ providedIn: "root" })
export class AuthService {
  private api = inject(ApiService);

  private router = inject(Router);

  user = signal<User | null>(null);

  token = signal(sessionStorage.getItem("fonno-token") || "");

  private lastInteraction = Date.now();

  constructor() {
    for (const event of ["pointerdown", "keydown", "touchstart"])
      window.addEventListener(
        event,
        () => (this.lastInteraction = Date.now()),
        { passive: true },
      );

    window.setInterval(() => {
      if (this.token() && Date.now() - this.lastInteraction >= 30 * 60000)
        void this.logout();
    }, 15000);
  }

  can(permission: string) {
    const user = this.user();
    if (user?.role === "GENERAL") return true;
    if (adminOnlyModules.has(permission.split(":")[0]) || adminOnlyPermissions.has(permission))
      return false;
    return (
      !!user?.permissions.includes(permission)
    );
  }

  async restore() {
    if (!this.token()) return false;

    try {
      this.user.set(await this.api.get<User>("auth/me"));

      return true;
    } catch {
      this.clear();

      return false;
    }
  }

  async login(username: string, password: string) {
    const r = await this.api.post<{ token: string }>("auth/login", {
      username,

      password,
    });

    this.lastInteraction = Date.now();

    this.token.set(r.token);

    sessionStorage.setItem("fonno-token", r.token);

    if (!(await this.restore())) throw new Error("No se pudo iniciar sesión.");
  }

  clear() {
    this.token.set("");

    this.user.set(null);

    sessionStorage.removeItem("fonno-token");
  }

  async logout() {
    try {
      await this.api.post("auth/logout");
    } catch {
      /* El cierre local también funciona con una sesión vencida. */
    } finally {
      this.clear();

      await this.router.navigateByUrl("/login");
    }
  }
}
