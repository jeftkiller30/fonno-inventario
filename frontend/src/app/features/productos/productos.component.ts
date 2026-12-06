import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { modules } from "../../core/models/catalog.config";
import { RecordsPage } from "../../shared/pages/records-page";
import { DialogosRegistroComponent } from "../../shared/components/dialogos-registro/dialogos-registro.component";
import { EstadoComponent } from "../../shared/components/estado/estado.component";
import { IconoComponent } from "../../shared/components/icono/icono.component";
import { productPhoto } from "../../shared/components/editor/product-photo";
import { memoryLabel } from "../../core/models/product-memory";
import { DialogDirective } from "../../shared/directives/dialog.directive";

const xlsxMime =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const maxImportBytes = 1024 * 1024;

@Component({
  selector: "app-productos",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    RouterLinkActive,
    DialogosRegistroComponent,
    EstadoComponent,
    IconoComponent,
    DialogDirective,
  ],
  templateUrl: "./productos.component.html",
  styleUrl: "./productos.component.scss",
})
export class ProductosComponent extends RecordsPage {
  memoryLabel = memoryLabel;
  override module = "products";
  override config = modules["products"];
  importOpen = false;
  importFile: File | null = null;
  importError = "";
  importingExcel = false;
  downloadingTemplate = false;
  override get statuses() {
    return ["true", "false"];
  }
  private failedPhotos = new Set<string>();

  closeImport() {
    if (this.importingExcel) return;
    this.importOpen = false;
    this.importFile = null;
    this.importError = "";
  }

  selectImportFile(event: Event) {
    const field = event.target as HTMLInputElement;
    const file = field.files?.item(0) ?? null;
    this.importFile = null;
    this.importError = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      this.importError = "Selecciona un archivo de Excel con extensión .xlsx.";
    } else if (!file.size || file.size > maxImportBytes) {
      this.importError = "Selecciona un archivo .xlsx de hasta 1 MB.";
    } else {
      this.importFile = file;
      return;
    }
    field.value = "";
  }

  async downloadImportTemplate() {
    if (this.downloadingTemplate) return;
    this.downloadingTemplate = true;
    try {
      await this.api.download(
        "products/import-template.xlsx",
        "plantilla-productos-fonno.xlsx",
      );
    } catch {
      this.ui.notify(
        "No se pudo descargar la plantilla de productos. Intenta nuevamente.",
        true,
      );
    } finally {
      this.downloadingTemplate = false;
    }
  }

  async importExcel() {
    const file = this.importFile;
    if (!this.writable || !file || this.importingExcel) return;

    this.importingExcel = true;
    this.importError = "";
    try {
      const body = file.slice(0, file.size, xlsxMime);
      const result = await this.api.post<{ imported: number; message: string }>(
        "products/import.xlsx",
        body,
      );
      this.importOpen = false;
      this.importFile = null;
      this.ui.notify(result.message);
      this.page = 1;
      void this.load();
    } catch (error: any) {
      this.importError =
        error?.error?.message ||
        "No se pudo importar el Excel de productos. Intenta nuevamente.";
    } finally {
      this.importingExcel = false;
    }
  }

  register(kind: "cellphone" | "accessory") {
    this.productKind = kind;
    super.newRecord();
  }

  override edit(product: any) {
    this.productKind = product.serialized ? "cellphone" : "accessory";
    super.edit(product);
  }

  photo(product: any): string {
    return productPhoto(product, this.failedPhotos);
  }

  photoFailed(source: string) {
    this.failedPhotos.add(source);
  }

  override async view(product: any) {
    await super.view(product);
    this.selected = { ...product, image: this.photo(product) };
  }
}
