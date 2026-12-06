import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { AuthService } from "../services/auth.service";
export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService),
    router = inject(Router);
  return !route.data["permission"] || auth.can(route.data["permission"])
    ? true
    : router.parseUrl("/profile");
};
