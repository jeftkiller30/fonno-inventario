import { Injectable, inject } from "@angular/core";
import { HttpClient, HttpParams } from "@angular/common/http";
import { firstValueFrom } from "rxjs";
@Injectable({ providedIn: "root" })
export class ApiService {
  private http = inject(HttpClient);
  get<T = any>(
    path: string,
    params: Record<string, any> = {},
    timeout?: number,
  ): Promise<T> {
    return firstValueFrom(
      this.http.get<T>("/api/" + path, {
        timeout,
        params: new HttpParams({
          fromObject: Object.fromEntries(
            Object.entries(params).filter(
              ([, v]) => v !== "" && v !== null && v !== undefined,
            ),
          ),
        }),
      }),
    );
  }
  post<T = any>(path: string, body: unknown = {}): Promise<T> {
    return firstValueFrom(this.http.post<T>("/api/" + path, body));
  }
  put<T = any>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>("/api/" + path, body));
  }
  delete<T = any>(path: string): Promise<T> {
    return firstValueFrom(this.http.delete<T>("/api/" + path));
  }
  async download(
    path: string,
    name: string,
    params: Record<string, string> = {},
  ) {
    const blob = await firstValueFrom(
      this.http.get("/api/" + path, { params, responseType: "blob" }),
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
