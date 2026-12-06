import { Injectable, inject } from "@angular/core";
import { ApiService } from "./api.service";
@Injectable({ providedIn: "root" })
export class DashboardService {
  private api = inject(ApiService);
  load() {
    return this.api.get("dashboard");
  }
}
