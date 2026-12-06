import { Component } from "@angular/core";

import { CommonModule } from "@angular/common";

import { FormsModule } from "@angular/forms";

import { modules } from "../../core/models/catalog.config";

import { RecordsPage } from "../../shared/pages/records-page";

import { DialogosRegistroComponent } from "../../shared/components/dialogos-registro/dialogos-registro.component";

import { EstadoComponent } from "../../shared/components/estado/estado.component";

@Component({
  selector: "app-conteos",

  standalone: true,

  imports: [
    CommonModule,

    FormsModule,

    DialogosRegistroComponent,

    EstadoComponent,
  ],

  templateUrl: "./conteos.component.html",

  styleUrl: "./conteos.component.scss",
})
export class ConteosComponent extends RecordsPage {
  override module = "stock-counts";

  override config = modules["stock-counts"];

  countStatus = "";
  countLocation = "";

  get visibleCounts() {
    return this.rows.filter(row =>
      (!this.countStatus || row.status === this.countStatus) &&
      (!this.countLocation || row.location?.id === this.countLocation)
    );
  }

  get pendingCounts() {
    return this.rows.filter(row => row.status === "PENDING").length;
  }

  get confirmedCounts() {
    return this.rows.filter(row => row.status === "FINALIZED").length;
  }
}
