import { Component, Input } from "@angular/core";
import { LucideAngularModule } from "lucide-angular";
@Component({
  selector: "app-icon",
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: "./icono.component.html",
  styleUrl: "./icono.component.scss",
})
export class IconoComponent {
  @Input() name = "box";
  @Input() size = 20;
}
