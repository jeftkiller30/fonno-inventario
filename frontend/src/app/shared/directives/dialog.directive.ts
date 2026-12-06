import {
  AfterViewInit,
  Directive,
  ElementRef,
  HostListener,
  OnDestroy,
  inject,
} from "@angular/core";
@Directive({ selector: "[appDialog]", standalone: true })
export class DialogDirective implements AfterViewInit, OnDestroy {
  private el: ElementRef<HTMLElement> = inject(ElementRef);
  private previous = document.activeElement as HTMLElement | null;
  private elements() {
    return Array.from(
      this.el.nativeElement.querySelectorAll<HTMLElement>(
        'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex="0"]',
      ),
    ).filter((e) => e.offsetParent !== null);
  }
  ngAfterViewInit() {
    queueMicrotask(() => this.elements()[0]?.focus());
  }
  @HostListener("keydown", ["$event"]) keydown(event: KeyboardEvent) {
    if (event.key !== "Tab") return;
    const items = this.elements(),
      first = items[0],
      last = items.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }
  ngOnDestroy() {
    if (this.previous?.isConnected) this.previous.focus();
  }
}
