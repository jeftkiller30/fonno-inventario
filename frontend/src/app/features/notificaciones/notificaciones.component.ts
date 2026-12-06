import { Component } from "@angular/core";
import { notificationDestination, type InventoryNotification } from "../../core/models/notification";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { modules } from "../../core/models/catalog.config";
import { RecordsPage } from "../../shared/pages/records-page";
import { DialogosRegistroComponent } from "../../shared/components/dialogos-registro/dialogos-registro.component";
import { IconoComponent } from "../../shared/components/icono/icono.component";
@Component({
  selector: "app-notificaciones",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    RouterLinkActive,
    DialogosRegistroComponent,
    IconoComponent,
  ],
  templateUrl: "./notificaciones.component.html",
  styleUrl: "./notificaciones.component.scss",
})
export class NotificacionesComponent extends RecordsPage {
  override module = "notifications";
  override config = modules["notifications"];

  notificationLink(notification: InventoryNotification) {
    return notificationDestination(notification, permission => this.auth.can(permission));
  }
}
