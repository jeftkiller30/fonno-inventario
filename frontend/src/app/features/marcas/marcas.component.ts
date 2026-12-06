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
  selector: "app-marcas",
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
  templateUrl: "./marcas.component.html",
  styleUrl: "./marcas.component.scss",
})
export class MarcasComponent extends RecordsPage {
  override module = "brands";
  override config = modules["brands"];

  private readonly logoBrands = new Set(["honor", "xiaomi", "motorola", "apple", "samsung"]);

  brandLogo(name: string | undefined): string | null {
    const slug = name?.trim().toLowerCase() ?? "";
    return this.logoBrands.has(slug) ? `assets/brand-logos/${slug}.svg` : null;
  }
}
