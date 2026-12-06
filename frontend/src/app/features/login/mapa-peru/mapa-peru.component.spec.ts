import "@angular/compiler";
import { DOCUMENT } from "@angular/common";
import {
  ElementRef,
  EnvironmentInjector,
  NgZone,
  createEnvironmentInjector,
  runInInjectionContext,
} from "@angular/core";
import assert from "node:assert/strict";
import { test } from "node:test";
import { MapaPeruComponent } from "./mapa-peru.component";

test("Perú: pausa SMIL por visibilidad y movimiento reducido, y retira sus listeners", () => {
  const visibilityListeners = new Set<() => void>();
  const motionListeners = new Set<() => void>();
  const playback: string[] = [];
  const pausedClasses: boolean[] = [];
  const pageListeners = new Set<() => void>();
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 0;
  let starts = 0;
  const motion = {
    matches: false,
    addEventListener: (type: string, listener: () => void) => {
      assert.equal(type, "change");
      motionListeners.add(listener);
    },
    removeEventListener: (type: string, listener: () => void) => {
      assert.equal(type, "change");
      motionListeners.delete(listener);
    },
  };
  const documentStub = {
    hidden: false,
    defaultView: {
      requestAnimationFrame: (callback: FrameRequestCallback) => {
        frames.set(++nextFrame, callback);
        return nextFrame;
      },
      cancelAnimationFrame: (id: number) => frames.delete(id),
      addEventListener: (_type: string, listener: () => void) =>
        pageListeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) =>
        pageListeners.delete(listener),
      matchMedia: (query: string) => {
        assert.equal(query, "(prefers-reduced-motion: reduce)");
        return motion;
      },
    },
    addEventListener: (type: string, listener: () => void) => {
      assert.equal(type, "visibilitychange");
      visibilityListeners.add(listener);
    },
    removeEventListener: (type: string, listener: () => void) => {
      assert.equal(type, "visibilitychange");
      visibilityListeners.delete(listener);
    },
  };
  const svgStub = {
    setCurrentTime: (time: number) => assert.equal(time, 0),
    querySelectorAll: () => [{ beginElement: () => starts++ }],
    classList: {
      toggle: (name: string, paused: boolean) => {
        assert.equal(name, "motion-paused");
        pausedClasses.push(paused);
      },
    },
    pauseAnimations: () => playback.push("paused"),
    unpauseAnimations: () => playback.push("running"),
  };
  const injector = createEnvironmentInjector(
    [
      { provide: DOCUMENT, useValue: documentStub },
      {
        provide: NgZone,
        useValue: { runOutsideAngular: (work: () => void) => work() },
      },
    ],
    null as unknown as EnvironmentInjector,
  );
  const component = runInInjectionContext(
    injector,
    () => new MapaPeruComponent(),
  );
  component.scene = new ElementRef(svgStub as unknown as SVGSVGElement);

  try {
    component.ngAfterViewInit();
    assert.deepEqual(playback, ["running"]);
    // La navegación y la recarga arrancan SMIL tras insertar el SVG.
    assert.equal(starts, 0);
    frames.get(1)?.(0);
    frames.delete(1);
    assert.equal(starts, 1);
    pageListeners.forEach((listener) => listener());
    assert.equal(
      starts,
      1,
      "restaurar la página no reinicia una órbita activa",
    );

    motion.matches = true;
    motionListeners.forEach((listener) => listener());
    assert.equal(playback.at(-1), "paused");

    // Volver a permitir movimiento no reactiva una pestaña oculta.
    documentStub.hidden = true;
    motion.matches = false;
    motionListeners.forEach((listener) => listener());
    assert.equal(playback.at(-1), "paused");

    documentStub.hidden = false;
    visibilityListeners.forEach((listener) => listener());
    assert.equal(playback.at(-1), "running");

    documentStub.hidden = true;
    visibilityListeners.forEach((listener) => listener());
    assert.equal(playback.at(-1), "paused");
    assert.deepEqual(pausedClasses, [
      false,
      false,
      false,
      true,
      true,
      false,
      true,
    ]);

    component.ngOnDestroy();
    assert.equal(motionListeners.size, 0);
    assert.equal(visibilityListeners.size, 0);
    assert.equal(pageListeners.size, 0);

    const callsBeforeDestroy = playback.length;
    documentStub.hidden = false;
    motionListeners.forEach((listener) => listener());
    visibilityListeners.forEach((listener) => listener());
    assert.equal(playback.length, callsBeforeDestroy);
  } finally {
    component.ngOnDestroy();
    injector.destroy();
  }
});
