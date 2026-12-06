import { Component, inject } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { WebMcpService } from "./core/services/webmcp.service";
import { UiService } from "./core/services/ui.service";
@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: "./app.component.html",
  styleUrl: "./app.component.scss",
})
export class AppComponent {
  ui = inject(UiService);
  mcp = inject(WebMcpService);
  constructor() {
    this.mcp.register();
  }
  ngOnDestroy() {
    this.mcp.dispose();
  }
}
