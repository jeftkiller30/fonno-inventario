import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { modules } from "../../core/models/catalog.config";
import { RecordsPage } from "../../shared/pages/records-page";
import { DialogosRegistroComponent } from "../../shared/components/dialogos-registro/dialogos-registro.component";
import { IconoComponent } from "../../shared/components/icono/icono.component";
import { productPhoto } from "../../shared/components/editor/product-photo";
@Component({
  selector: "app-inventario",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    RouterLinkActive,
    DialogosRegistroComponent,
    IconoComponent,
  ],
  templateUrl: "./inventario.component.html",
  styleUrl: "./inventario.component.scss",
})
export class InventarioComponent extends RecordsPage {
  override module = "inventory";
  override config = modules["inventory"];
  readonly failedPhotos = new Set<string>();

  photo(product: Parameters<typeof productPhoto>[0]): string {
    return productPhoto(product, this.failedPhotos);
  }
}
