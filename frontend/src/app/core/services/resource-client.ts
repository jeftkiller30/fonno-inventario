import { ApiService } from "./api.service";
export class ResourceClient {
  constructor(
    protected api: ApiService,
    protected path: string,
  ) {}
  list(params: Record<string, any> = {}) {
    return this.api.get(this.path, params);
  }
  detail(id: string) {
    return this.api.get(this.path + "/" + id);
  }
  create(body: unknown) {
    return this.api.post(this.path, body);
  }
  update(id: string, body: unknown) {
    return this.api.put(this.path + "/" + id, body);
  }
  action(id: string, action: string, body: unknown = {}) {
    return this.api.post(this.path + "/" + id + "/" + action, body);
  }
}
