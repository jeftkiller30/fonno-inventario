import { Component, inject } from "@angular/core";
import { HttpErrorResponse } from "@angular/common/http";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router } from "@angular/router";
import { AuthService } from "../../core/services/auth.service";
import { ApiService } from "../../core/services/api.service";
import { IconoComponent } from "../../shared/components/icono/icono.component";
import { MapaPeruComponent } from "./mapa-peru/mapa-peru.component";
@Component({
  selector: "app-login",
  standalone: true,
  imports: [ReactiveFormsModule, IconoComponent, MapaPeruComponent],
  templateUrl: "./login.component.html",
  styleUrl: "./login.component.scss",
})
export class LoginComponent {
  auth = inject(AuthService);
  api = inject(ApiService);
  router = inject(Router);
  fb = inject(FormBuilder);
  showRecoveryHelp = false;
  busy = false;
  error = "";
  showPassword = false;
  form = this.fb.nonNullable.group({
    username: ["", Validators.required],
    password: ["", Validators.required],
  });
  async submit() {
    if (this.busy) return;
    this.busy = true;
    this.error = "";
    try {
      const { username, password } = this.form.getRawValue();
      await this.waitForBackend();
      await this.auth.login(username, password);
      await this.router.navigateByUrl("/dashboard");
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        this.error =
          error.status === 0 || error.status >= 500
            ? "El servicio de inventario no está disponible. Vuelve a intentarlo en unos segundos."
            : error.error?.message ||
              "Revisa los datos e inténtalo nuevamente.";
      } else {
        this.error =
          error instanceof Error
            ? error.message
            : "No se pudo completar la solicitud.";
      }
    } finally {
      this.busy = false;
    }
  }

  private async waitForBackend() {
    const maxChecks = 4;
    for (let check = 1; ; check++) {
      try {
        await this.api.get("health", {}, 2000);
        return;
      } catch (error) {
        if (
          check === maxChecks ||
          !(
            error instanceof HttpErrorResponse &&
            (error.status === 0 || error.status >= 500)
          )
        )
          throw error;
        await new Promise<void>((resolve) => setTimeout(resolve, 800));
      }
    }
  }
}
