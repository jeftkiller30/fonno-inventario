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
  selector: "app-auditoria",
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
  templateUrl: "./auditoria.component.html",
  styleUrl: "./auditoria.component.scss",
})
export class AuditoriaComponent extends RecordsPage {
  override module = "audit";
  override config = modules["audit"];
}
