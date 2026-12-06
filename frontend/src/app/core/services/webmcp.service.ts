import { Injectable, inject } from "@angular/core";
import { Router } from "@angular/router";
import { ApiService } from "./api.service";
import { AuthService } from "./auth.service";
@Injectable({ providedIn: "root" })
export class WebMcpService {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private lifecycle = new AbortController();
  register() {
    const ctx = (document as any).modelContext;
    if (!ctx?.registerTool) return;
    const tools = [
      {
        name: "fonno_read_inventory",
        title: "Consultar inventario FONNO",
        description:
          "Lee el inventario autorizado de la sesión activa y muestra la página de inventario.",
        inputSchema: {
          type: "object",
          properties: {
            search: { type: "string" },
            locationId: { type: "string" },
          },
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true, untrustedContentHint: true },
        execute: async (input: any) => {
          if (!this.auth.can("inventory:read"))
            throw new Error("Inicie sesión con permiso de inventario.");
          if (
            !input ||
            typeof input !== "object" ||
            Object.keys(input).some(
              (k) => !["search", "locationId"].includes(k),
            ) ||
            Object.values(input).some((v) => typeof v !== "string")
          )
            throw new Error("Filtros inválidos.");
          const result = await this.api.get("inventory", {
            ...input,
            limit: 100,
          });
          await this.router.navigate(["/inventory"], { queryParams: input });
          return result;
        },
      },
    ];
    for (const tool of tools)
      try {
        void Promise.resolve(
          ctx.registerTool(tool, { signal: this.lifecycle.signal }),
        ).catch(() => {});
      } catch {
        /* Navegadores sin implementación compatible. */
      }
  }
  dispose() {
    this.lifecycle.abort();
  }
}
