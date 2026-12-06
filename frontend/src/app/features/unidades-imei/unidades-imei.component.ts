import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { modules } from "../../core/models/catalog.config";
import { RecordsPage } from "../../shared/pages/records-page";
import { DialogosRegistroComponent } from "../../shared/components/dialogos-registro/dialogos-registro.component";
import { EstadoComponent } from "../../shared/components/estado/estado.component";
import { IconoComponent } from "../../shared/components/icono/icono.component";
@Component({
  selector: "app-unidades-imei",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    RouterLinkActive,
    DialogosRegistroComponent,
    EstadoComponent,
    IconoComponent,
  ],
  templateUrl: "./unidades-imei.component.html",
  styleUrl: "./unidades-imei.component.scss",
})
export class UnidadesImeiComponent extends RecordsPage {
  override module = "product-units";
  override config = modules["product-units"];
}
