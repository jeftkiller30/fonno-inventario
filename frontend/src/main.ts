import { importProvidersFrom, LOCALE_ID } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { provideRouter } from "@angular/router";
import { registerLocaleData } from "@angular/common";
import locale from "@angular/common/locales/es-PE";
import { LucideAngularModule, icons } from "lucide-angular";
import { AppComponent } from "./app/app.component";
import { routes } from "./app/routes";
import { jwtInterceptor } from "./app/core/interceptors/jwt.interceptor";
registerLocaleData(locale);
bootstrapApplication(AppComponent, {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([jwtInterceptor])),
    { provide: LOCALE_ID, useValue: "es-PE" },
    importProvidersFrom(LucideAngularModule.pick(icons)),
  ],
}).catch(console.error);
