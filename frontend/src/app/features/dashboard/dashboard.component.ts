import { Component, OnInit, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { RouterLink } from "@angular/router";
import { DashboardService } from "../../core/services/dashboard.service";
import { storeBranding } from "../../core/models/store-branding";
import { AuthService } from "../../core/services/auth.service";
import { IconoComponent } from "../../shared/components/icono/icono.component";
import { GraficoComponent } from "../../shared/components/grafico/grafico.component";
@Component({
  selector: "app-dashboard",
  standalone: true,
  imports: [CommonModule, RouterLink, IconoComponent, GraficoComponent],
  templateUrl: "./dashboard.component.html",
  styleUrl: "./dashboard.component.scss",
})
export class DashboardComponent implements OnInit {
  service = inject(DashboardService);
  auth = inject(AuthService);
  data: any;
  error = "";
  today = new Date();
  brand = storeBranding;
  kpis = [
    {
      key: "totalProducts",
      title: "Total de productos",
      icon: "smartphone",
      color: "orange",
      detail: "Productos activos",
    },
    {
      key: "available",
      title: "Stock disponible",
      icon: "box",
      color: "green",
      detail: "Unidades en tu alcance",
    },
    {
      key: "totalStores",
      title: "Total de tiendas",
      icon: "store",
      color: "yellow",
      detail: "Tiendas registradas",
    },
    {
      key: "lowStockCount",
      title: "Alertas de stock",
      icon: "triangle-alert",
      color: "rose",
      detail: "Ubicaciones con stock bajo",
    },
  ];
  quick = [
    {
      path: "/transfers",
      label: "Transferir productos",
      icon: "arrow-left-right",
      permission: "transfers:write",
    },
    {
      path: "/products",
      label: "Nuevo producto",
      icon: "plus",
      permission: "products:write",
    },
  ];
  ngOnInit() {
    void this.load();
  }
  async load() {
    this.error = "";
    try {
      this.data = await this.service.load();
    } catch (e: any) {
      this.error = e?.error?.message || "No se pudo cargar el dashboard.";
    }
  }
  activity(a: string) {
    return (
      (
        {
          LOGIN: "Inició sesión",
          SEED: "Inventario inicial",
          CREATE: "Creó un registro",
          UPDATE: "Actualizó un registro",
          RECEIVE: "Recepcionó productos",
        } as any
      )[a] || a
    );
  }
}
