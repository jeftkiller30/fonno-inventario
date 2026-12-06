import { Injectable, inject } from "@angular/core";
import { ApiService } from "./api.service";
import { ResourceClient } from "./resource-client";
@Injectable({ providedIn: "root" })
export class SuppliersService extends ResourceClient {
  constructor() {
    super(inject(ApiService), "suppliers");
  }
}
