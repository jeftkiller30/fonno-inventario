import { Component, Input } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { RecordsPage } from "../../pages/records-page";
import { DialogDirective } from "../../directives/dialog.directive";
import { EditorComponent } from "../editor/editor.component";
import { OperacionComponent } from "../operacion/operacion.component";
import { EstadoComponent } from "../estado/estado.component";
import { IconoComponent } from "../icono/icono.component";
import { memoryLabel } from "../../../core/models/product-memory";
import { RegistroStockComponent } from "../registro-stock/registro-stock.component";
import { auditFields, auditModuleName } from "./audit-fields";
@Component({
  selector: "app-dialogos-registro",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    DialogDirective,
    EditorComponent,
    OperacionComponent,
    EstadoComponent,
    IconoComponent,
    RegistroStockComponent,
  ],
  templateUrl: "./dialogos-registro.component.html",
  styleUrl: "./dialogos-registro.component.scss",
})
export class DialogosRegistroComponent {
  memoryLabel = memoryLabel;
  auditModuleName = auditModuleName;
  private auditRecord: unknown;
  private auditRows: ReturnType<typeof auditFields> = [];
  @Input({ required: true }) page!: RecordsPage;

  get auditChanges() {
    this.refreshAuditFields();
    return this.auditRows.filter(field => field.changed && !field.technical);
  }

  get auditOtherFields() {
    this.refreshAuditFields();
    return this.auditRows.filter(field => !field.changed || field.technical);
  }

  private refreshAuditFields() {
    if (this.auditRecord === this.page.selected) return;
    this.auditRecord = this.page.selected;
    this.auditRows = auditFields(this.page.selected?.before, this.page.selected?.after);
  }
}
