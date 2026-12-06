import { Injectable, signal } from "@angular/core";
@Injectable({ providedIn: "root" })
export class UiService {
  message = signal("");
  error = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;
  notify(message: string, error = false) {
    this.message.set(message);
    this.error.set(error);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.message.set(""), 6500);
  }
  fail(e: any) {
    this.notify(
      e?.error?.errors
        ?.map((x: any) => `${x.field}: ${x.message}`)
        .join(" · ") ||
        e?.error?.message ||
        e?.message ||
        "No se pudo completar la operación.",
      true,
    );
  }
}
