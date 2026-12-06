import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { modules } from "../../core/models/catalog.config";
import { RecordsPage } from "../../shared/pages/records-page";
import { DialogosRegistroComponent } from "../../shared/components/dialogos-registro/dialogos-registro.component";
import { IconoComponent } from "../../shared/components/icono/icono.component";
@Component({
  selector: "app-roles",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    RouterLinkActive,
    DialogosRegistroComponent,
    IconoComponent,
  ],
  templateUrl: "./roles.component.html",
  styleUrl: "./roles.component.scss",
})
export class RolesComponent extends RecordsPage {
  override module = "roles";
  override config = modules["roles"];
}
