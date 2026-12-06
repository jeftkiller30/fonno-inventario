import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { modules } from "../../core/models/catalog.config";
import { RecordsPage } from "../../shared/pages/records-page";
import { DialogosRegistroComponent } from "../../shared/components/dialogos-registro/dialogos-registro.component";
import { IconoComponent } from "../../shared/components/icono/icono.component";
@Component({
  selector: "app-configuracion",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    RouterLinkActive,
    DialogosRegistroComponent,
    IconoComponent,
  ],
  templateUrl: "./configuracion.component.html",
  styleUrl: "./configuracion.component.scss",
})
export class ConfiguracionComponent extends RecordsPage {
  override module = "settings";
  override config = modules["settings"];
}
