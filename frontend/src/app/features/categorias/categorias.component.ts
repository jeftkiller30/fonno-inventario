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
  selector: "app-categorias",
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
  templateUrl: "./categorias.component.html",
  styleUrl: "./categorias.component.scss",
})
export class CategoriasComponent extends RecordsPage {
  override module = "categories";
  override config = modules["categories"];
}
