import { Component, inject } from "@angular/core";

import { CommonModule } from "@angular/common";

import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { catchError, distinctUntilChanged, EMPTY, from, map, switchMap } from "rxjs";

import { modules } from "../../core/models/catalog.config";

import { RecordsPage } from "../../shared/pages/records-page";

import { DialogosRegistroComponent } from "../../shared/components/dialogos-registro/dialogos-registro.component";

import { EstadoComponent } from "../../shared/components/estado/estado.component";

@Component({
  selector: "app-reposiciones",

  standalone: true,

  imports: [
    CommonModule,

    FormsModule,

    DialogosRegistroComponent,

    EstadoComponent,
  ],

  templateUrl: "./reposiciones.component.html",

  styleUrl: "./reposiciones.component.scss",
})
export class ReposicionesComponent extends RecordsPage {
  private readonly router = inject(Router);
  override module = "replenishments";

  override config = modules["replenishments"];

  override ngOnInit() {
    super.ngOnInit();
    this.subscriptions.add(
      this.route.queryParams.pipe(
        map(params => params["replenishmentId"] as string | undefined),
        distinctUntilChanged(),
        switchMap(id => {
          this.selected = null;
          if (!id) return EMPTY;
          return from(this.resources.for("replenishments").detail(encodeURIComponent(id))).pipe(
            catchError(error => {
              this.ui.fail(error);
              return EMPTY;
            }),
          );
        }),
      ).subscribe(request => void this.view(request)),
    );
  }

  override closeDetail() {
    super.closeDetail();
    if (!this.route.snapshot.queryParamMap.has("replenishmentId")) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { replenishmentId: null },
      queryParamsHandling: "merge",
      replaceUrl: true,
    });
  }
}
