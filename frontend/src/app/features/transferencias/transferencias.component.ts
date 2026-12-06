import { Component, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink, RouterLinkActive } from "@angular/router";
import { catchError, distinctUntilChanged, EMPTY, from, map, switchMap } from "rxjs";
import { modules } from "../../core/models/catalog.config";
import { RecordsPage } from "../../shared/pages/records-page";
import { DialogosRegistroComponent } from "../../shared/components/dialogos-registro/dialogos-registro.component";
import { EstadoComponent } from "../../shared/components/estado/estado.component";
import { IconoComponent } from "../../shared/components/icono/icono.component";
import { OperacionComponent, type TransferRequest } from "../../shared/components/operacion/operacion.component";
@Component({
  selector: "app-transferencias",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    RouterLinkActive,
    DialogosRegistroComponent,
    EstadoComponent,
    IconoComponent,
    OperacionComponent,
  ],
  templateUrl: "./transferencias.component.html",
  styleUrl: "./transferencias.component.scss",
})
export class TransferenciasComponent extends RecordsPage {
  private readonly router = inject(Router);
  override module = "transfers";
  override config = modules["transfers"];
  requestingTransfer = false;
  requestToSend?: TransferRequest;

  get canRequestTransfer() {
    return this.writable && ["GENERAL", "MANAGER", "SELLER"].includes(this.auth.user()?.role ?? "");
  }

  override ngOnInit() {
    super.ngOnInit();
    this.subscriptions.add(
      this.route.queryParams.pipe(
        map((params) => params["transferId"] as string | undefined),
        distinctUntilChanged(),
        switchMap((id) => {
          this.selected = null;
          if (!id) return EMPTY;
          return from(this.resources.for("transfers").detail(encodeURIComponent(id))).pipe(
            catchError((error) => {
              this.ui.fail(error);
              return EMPTY;
            }),
          );
        }),
      ).subscribe((transfer) => void this.view(transfer)),
    );
  }

  override closeDetail() {
    super.closeDetail();
    if (this.route.snapshot.queryParamMap.has("transferId")) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { transferId: null },
        queryParamsHandling: "merge",
        replaceUrl: true,
      });
    }
  }

  override async action(record: any, name: string, label: string) {
    if (name === "prepare-request") {
      if (!this.writable || record.status !== "REQUESTED" || !this.canTransferAt(record.originId)) return;
      this.closeDetail();
      this.requestToSend = record;
      return;
    }
    await super.action(record, name, label);
  }

  closeTransferRequest() {
    this.requestingTransfer = false;
    this.requestToSend = undefined;
  }

  finishTransferRequest() {
    this.closeTransferRequest();
    this.saved();
  }
}
