import { Component, Input } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink, RouterLinkActive } from "@angular/router";
import type { MainLayoutComponent } from "../main-layout/main-layout.component";
import { IconoComponent } from "../../shared/components/icono/icono.component";
@Component({
  selector: "app-sidebar",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    RouterLinkActive,
    IconoComponent,
  ],
  templateUrl: "./sidebar.component.html",
  styleUrl: "./sidebar.component.scss",
})
export class SidebarComponent {
  @Input({ required: true }) layout!: MainLayoutComponent;
}
