import type Lenis from "lenis";

/** Lets the GSAP side take over driving `lenis.raf` from the scroll shell's own rAF loop. */
export type LenisFrameLoop = {
  pause: () => void;
  resume: () => void;
};

type BindFn = (lenis: Lenis, loop: LenisFrameLoop) => () => void;

let activeLenis: Lenis | null = null;
let activeLoop: LenisFrameLoop | null = null;
let bindFn: BindFn | null = null;
let unbind: (() => void) | null = null;

function syncBridge() {
  unbind?.();
  unbind = null;

  if (activeLenis && activeLoop && bindFn) {
    unbind = bindFn(activeLenis, activeLoop);
  }
}

/** Called from the scroll shell. Must not import GSAP ScrollTrigger. */
export function setActiveLenis(lenis: Lenis | null, loop: LenisFrameLoop | null = null) {
  activeLenis = lenis;
  activeLoop = lenis ? loop : null;
  syncBridge();
}

/** Called when a route actually uses ScrollTrigger (today: `/projects` list pin). */
export function registerLenisScrollTriggerBind(bind: BindFn) {
  bindFn = bind;
  syncBridge();

  return () => {
    if (bindFn !== bind) {
      return;
    }

    unbind?.();
    unbind = null;
    bindFn = null;
  };
}
