import { DOCUMENT } from "@angular/common";
import {
  AfterViewInit,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
  inject,
} from "@angular/core";

@Component({
  selector: "app-mapa-peru",
  standalone: true,
  templateUrl: "./mapa-peru.component.html",
  styleUrl: "./mapa-peru.component.scss",
})
export class MapaPeruComponent implements AfterViewInit, OnDestroy {
  @ViewChild("scene", { static: true }) scene!: ElementRef<SVGSVGElement>;

  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  private motion?: MediaQueryList;
  private startFrame?: number;
  private started = false;
  private readonly startMotion = () => {
    this.startFrame = undefined;
    const svg = this.scene.nativeElement;
    // Angular inserta el SVG después de cargar el documento. Iniciar SMIL
    // explícitamente evita depender del instante «0s» de la página.
    svg.setCurrentTime(0);
    svg
      .querySelectorAll<SVGAnimationElement>("animateMotion, animateTransform")
      .forEach((animation) => animation.beginElement());
    this.started = true;
    this.updateMotion();
  };
  private readonly updateMotion = () => {
    const svg = this.scene.nativeElement;
    const paused = this.document.hidden || Boolean(this.motion?.matches);
    svg.classList.toggle("motion-paused", paused);
    if (paused) svg.pauseAnimations();
    else {
      svg.unpauseAnimations();
      if (!this.started && this.startFrame === undefined) {
        this.startFrame = this.document.defaultView?.requestAnimationFrame(
          this.startMotion,
        );
      }
    }
  };

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.motion = this.document.defaultView?.matchMedia(
        "(prefers-reduced-motion: reduce)",
      );
      this.motion?.addEventListener("change", this.updateMotion);
      this.document.addEventListener("visibilitychange", this.updateMotion);
      this.document.defaultView?.addEventListener(
        "pageshow",
        this.updateMotion,
      );
      this.updateMotion();
    });
  }

  ngOnDestroy(): void {
    this.motion?.removeEventListener("change", this.updateMotion);
    this.document.removeEventListener("visibilitychange", this.updateMotion);
    this.document.defaultView?.removeEventListener(
      "pageshow",
      this.updateMotion,
    );
    if (this.startFrame !== undefined) {
      this.document.defaultView?.cancelAnimationFrame(this.startFrame);
    }
  }
}
