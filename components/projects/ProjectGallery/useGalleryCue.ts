"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import { useExploreCue, type ExploreCueShowOptions } from "@/components/ui/ExploreCue/ExploreCueProvider";
import type { GalleryStage } from "@/lib/gallery/stage";

/** While scrolling, the gaps between pictures pass under a resting mouse. The cue stays up over them. */
const GAP_MS = 160;
/** A wheel or a trackpad never says that a zoom is over. */
const ZOOM_IDLE_MS = 200;

type UseGalleryCueOptions = {
  enabled: boolean;
  stageRef: RefObject<GalleryStage | null>;
  sectionRef: RefObject<HTMLElement | null>;
  layerRef: RefObject<HTMLElement | null>;
  /** What the pressed mouse is doing on the opened item. */
  gestureRef: RefObject<"idle" | "pressed" | "page" | "view">;
};

/**
 * The site's own cursor over the gallery. It says what a click would do at that very spot: open the picture,
 * step back out of it, or go to the one above or below. Asks the stage, which knows where the bent and moving
 * pictures are, with every movement of the mouse and after every drawn frame.
 *
 * Returns a function to call while a wheel or a trackpad zooms, with the factor.
 */
export function useGalleryCue({ enabled, stageRef, sectionRef, layerRef, gestureRef }: UseGalleryCueOptions) {
  const cue = useExploreCue();
  const zoomingRef = useRef<((factor: number) => void) | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const section = sectionRef.current;
    const layer = layerRef.current;
    if (!enabled || !stage || !section || !layer) return undefined;

    let mouse: { x: number; y: number; target: Node | null } | null = null;
    let swell: "in" | "out" | null = null;
    let gapTimer = 0;
    let swellTimer = 0;

    /* Read by the cue's styles, which hide the ordinary cursor. */
    const surfaces = [section, layer];
    surfaces.forEach((surface) => surface.setAttribute("data-explore-cue-target", "true"));
    let shown = false;
    const setShown = (next: boolean) => {
      if (next === shown) return;
      shown = next;
      surfaces.forEach((surface) => {
        if (next) surface.setAttribute("data-cue-over-media", "true");
        else surface.removeAttribute("data-cue-over-media");
      });
    };

    const clickWould = (): ExploreCueShowOptions | null => {
      if (!mouse) return null;
      const { x, y, target } = mouse;
      /* On the layer itself, not on the buttons and marks in it. */
      if (target !== layer && !section.contains(target)) return null;
      if (gestureRef.current === "page" || gestureRef.current === "view") return { label: "drag" };
      const under = stage.pick(x, y);
      const { focus } = stage;
      if (focus === null) {
        const inBox = target instanceof Element && target.closest("[data-gallery-index]") !== null;
        return under !== null || inBox ? { label: "zoom", sign: "plus" } : null;
      }
      if (swell) return { label: "zoom", sign: swell === "in" ? "plus" : "minus", swell };
      if (under !== null && under !== focus) return { label: under > focus ? "next" : "prev" };
      return { label: "zoom", sign: "minus" };
    };

    const hide = () => {
      window.clearTimeout(gapTimer);
      gapTimer = 0;
      cue.hide(section);
      setShown(false);
    };

    const update = (moved: boolean) => {
      const look = clickWould();
      if (look && mouse) {
        window.clearTimeout(gapTimer);
        gapTimer = 0;
        setShown(cue.show(section, { ...look, pointer: { x: mouse.x, y: mouse.y } }));
      } else if (moved) hide();
      else if (mouse && !gapTimer) gapTimer = window.setTimeout(hide, GAP_MS);
    };

    /* Heard after the gallery's own handlers, so the gesture is already known. `pointerover` also comes when
       something else slides under a mouse that rests. */
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        mouse = null;
        hide();
        return;
      }
      mouse = { x: event.clientX, y: event.clientY, target: event.target instanceof Node ? event.target : null };
      update(true);
    };
    const onLeave = () => {
      mouse = null;
      hide();
    };

    zoomingRef.current = (factor) => {
      if (Math.abs(factor - 1) < 0.002) return;
      swell = factor > 1 ? "in" : "out";
      window.clearTimeout(swellTimer);
      swellTimer = window.setTimeout(() => {
        swell = null;
        update(false);
      }, ZOOM_IDLE_MS);
      update(false);
    };

    const events = ["pointermove", "pointerover", "pointerdown", "pointerup", "pointercancel"] as const;
    events.forEach((type) => window.addEventListener(type, onPointer, { passive: true }));
    document.documentElement.addEventListener("pointerleave", onLeave);
    const detach = stage.onDraw(() => update(false));

    /* Coming from a card, the first picture lands under a mouse that has not moved since the click. */
    const resting = cue.mouse();
    if (resting) {
      mouse = { ...resting, target: document.elementFromPoint(resting.x, resting.y) };
      update(false);
    }

    return () => {
      detach();
      events.forEach((type) => window.removeEventListener(type, onPointer));
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.clearTimeout(swellTimer);
      zoomingRef.current = null;
      hide();
      surfaces.forEach((surface) => surface.removeAttribute("data-explore-cue-target"));
    };
  }, [cue, enabled, gestureRef, layerRef, sectionRef, stageRef]);

  return useCallback((factor: number) => zoomingRef.current?.(factor), []);
}
