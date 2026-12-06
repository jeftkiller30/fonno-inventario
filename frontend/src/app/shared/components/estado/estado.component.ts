import { Component, Input } from "@angular/core";
import { statusLabels } from "../../../core/models/catalog.config";
@Component({
  selector: "app-status",
  standalone: true,
  templateUrl: "./estado.component.html",
  styleUrl: "./estado.component.scss",
})
export class EstadoComponent {
  @Input() value: any;
  get label() {
    return typeof this.value === "boolean"
      ? this.value
        ? "Activo"
        : "Inactivo"
      : statusLabels[this.value] || this.value || "—";
  }
  get green() {
    return (
      this.value === true ||
      ["AVAILABLE", "RECEIVED", "PAID", "APPROVED", "FINALIZED"].includes(
        this.value,
      )
    );
  }
  get red() {
    return (
      this.value === false ||
      ["REJECTED", "CANCELLED", "DEFECTIVE", "EXPIRED", "RETURNED"].includes(
        this.value,
      )
    );
  }
  get yellow() {
    return [
      "PENDING",
      "REQUESTED",
      "SENT",
      "RESERVED",
      "ACTIVE",
      "IN_REVIEW",
      "WARRANTY",
    ].includes(this.value);
  }
}
