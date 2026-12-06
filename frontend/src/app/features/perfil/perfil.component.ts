import { Component, inject } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { AuthService } from "../../core/services/auth.service";
import { ApiService } from "../../core/services/api.service";
import { UiService } from "../../core/services/ui.service";
@Component({
  selector: "app-profile",
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: "./perfil.component.html",
  styleUrl: "./perfil.component.scss",
})
export class PerfilComponent {
  auth = inject(AuthService);
  api = inject(ApiService);
  ui = inject(UiService);
  fb = inject(FormBuilder);
  busy = false;
  form = this.fb.nonNullable.group({
    currentPassword: ["", Validators.required],
    password: ["", [Validators.required, Validators.minLength(12)]],
  });
  async submit() {
    if (this.form.invalid || this.busy) return;
    this.busy = true;
    try {
      await this.api.post("auth/change-password", this.form.getRawValue());
      this.ui.notify("Contraseña actualizada. Inicia sesión de nuevo.");
      await this.auth.logout();
    } catch (e) {
      this.ui.fail(e);
    } finally {
      this.busy = false;
    }
  }
}
