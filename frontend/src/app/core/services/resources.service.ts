import { Injectable, inject } from "@angular/core";
import { ApiService } from "./api.service";
import { ResourceClient } from "./resource-client";
import { ProductsService } from "./products.service";
import { InventoryService } from "./inventory.service";
import { StoresService } from "./stores.service";
import { SuppliersService } from "./suppliers.service";
import { TransfersService } from "./transfers.service";
import { UsersService } from "./users.service";
@Injectable({ providedIn: "root" })
export class ResourcesService {
  private api = inject(ApiService);
  private clients: Record<string, ResourceClient> = {
    products: inject(ProductsService),
    inventory: inject(InventoryService),
    stores: inject(StoresService),
    suppliers: inject(SuppliersService),
    transfers: inject(TransfersService),
    users: inject(UsersService),
  };
  for(path: string) {
    return (
      this.clients[path] ||
      (this.clients[path] = new ResourceClient(this.api, path))
    );
  }
}
