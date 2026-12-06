import { inject } from "@angular/core";
import { HttpInterceptorFn } from "@angular/common/http";
import { catchError, throwError } from "rxjs";
import { Router } from "@angular/router";
import { AuthService } from "../services/auth.service";
export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService),
    router = inject(Router, { optional: true }),
    token = auth.token();
  return next(
    token && req.url.startsWith("/api/")
      ? req.clone({ setHeaders: { Authorization: "Bearer " + token } })
      : req,
  ).pipe(
    catchError((error) => {
      if (error.status === 401 && !req.url.includes("/auth/login")) {
        auth.clear();
        void router?.navigateByUrl("/login");
      }
      return throwError(() => error);
    }),
  );
};
