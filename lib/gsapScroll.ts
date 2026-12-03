import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { registerLenisScrollTriggerBind } from "@/lib/lenisScrollTriggerBridge";

let registered = false;

export function registerGsapScrollTrigger() {
  if (registered || typeof window === "undefined") {
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  registered = true;

  registerLenisScrollTriggerBind((lenis, loop) => {
    /* Lenis scrolls the real document, so ScrollTrigger reads native scroll directly (no
       scrollerProxy). Drive Lenis from GSAP's ticker so the scroll write, ScrollTrigger's update and
       any tweens all happen in one loop, in a fixed order, every frame. `performance.now()` keeps the
       same time base as the rAF loop it replaces, so an in-flight scroll doesn't jump on handover. */
    const tick = () => {
      lenis.raf(performance.now());
    };

    loop.pause();
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    const unsubscribe = lenis.on("scroll", ScrollTrigger.update);

    return () => {
      unsubscribe?.();
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      loop.resume();
    };
  });
}

let refreshFrame = 0;

/**
 * `ScrollTrigger.refresh()` re-measures every trigger and forces a full style + layout pass. Mount
 * effects that each asked for one (pins, list mode, toolbar fade) now share a single refresh on the
 * next frame instead of stacking several — one of them synchronously mid-mount.
 */
export function scheduleScrollTriggerRefresh() {
  if (refreshFrame || typeof window === "undefined") {
    return;
  }

  refreshFrame = window.requestAnimationFrame(() => {
    refreshFrame = 0;
    ScrollTrigger.refresh();
  });
}

export { gsap, ScrollTrigger };
