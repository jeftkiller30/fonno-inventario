import { Component, ElementRef, Input, viewChild } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import type { MainLayoutComponent } from "../main-layout/main-layout.component";
import { IconoComponent } from "../../shared/components/icono/icono.component";
import { notificationDestination, type InventoryNotification } from "../../core/models/notification";
@Component({
  selector: "app-header",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IconoComponent],
  templateUrl: "./header.component.html",
  styleUrl: "./header.component.scss",
  host: { "(document:click)": "closeMenusOnOutsideClick($event)" },
})
export class HeaderComponent {
  @Input({ required: true }) layout!: MainLayoutComponent;
  notificationLink(notification: InventoryNotification) {
    return notificationDestination(notification, permission => this.layout.auth.can(permission));
  }
  private readonly notificationBell = viewChild<ElementRef<HTMLButtonElement>>("notificationBell");
  private readonly notificationPanel = viewChild<ElementRef<HTMLDivElement>>("notificationPanel");
  private readonly profileButton = viewChild<ElementRef<HTMLButtonElement>>("profileButton");
  private readonly profilePanel = viewChild<ElementRef<HTMLDivElement>>("profilePanel");

  closeMenusOnOutsideClick(event: MouseEvent) {
    if (!this.layout.notificationsOpen && !this.layout.profile) return;
    const path = event.composedPath();
    const clickedInside = (...refs: (ElementRef<HTMLElement> | undefined)[]) =>
      refs.some(ref => ref && path.includes(ref.nativeElement));

    if (this.layout.notificationsOpen && !clickedInside(this.notificationBell(), this.notificationPanel()))
      this.layout.notificationsOpen = false;
    if (this.layout.profile && !clickedInside(this.profileButton(), this.profilePanel()))
      this.layout.profile = false;
  }
}
