/**
 * Safari on an iPhone paints the area behind the clock, or behind its address bar, in one flat colour while
 * something with a background is stuck to that edge. It goes on doing so for as long as that same element is
 * there, even once it is no longer at the edge: after the header's strip on another page, after a menu, or
 * after the project bar has slid back in. So for two frames a copy stands in for it, which makes Safari look
 * again.
 */
function letGoOfEdge(bar: HTMLElement) {
  const focused = document.activeElement;
  const copy = bar.cloneNode(true) as HTMLElement;
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  bar.after(copy);
  bar.style.setProperty("display", "none");
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      bar.style.removeProperty("display");
      copy.remove();
      if (focused instanceof HTMLElement && bar.contains(focused)) focused.focus({ preventScroll: true });
    });
  });
}

/** The header, and on a project page its bar at the bottom. */
const BARS = '[data-app-navbar="true"], [data-overlay-toolbar-slide="true"]';

/** On `html` while a page is on its way in, or something covers it. */
const BUSY = /(^|\s)(route-pending|route-entering|page-fading|is-loading|is-nav-open|is-gallery-focus|is-overlay-\S+)(\s|$)/;
const SETTLE_MS = 120;

/** For a page that runs on behind the clock and the address bar: call it when that page is there. Returns what stops it. */
export function keepStatusBarClear() {
  if (!CSS.supports("-webkit-touch-callout", "none")) return undefined;
  const html = document.documentElement;
  let timer = 0;
  let wasBusy = true;
  const settle = () => {
    const bars = Array.from(document.querySelectorAll<HTMLElement>(BARS));
    /* Still sliding back in, which taking them out would cut short. */
    if (bars.some((bar) => bar.getAnimations({ subtree: true }).some((animation) => animation.playState === "running"))) {
      timer = window.setTimeout(settle, SETTLE_MS);
      return;
    }
    bars.forEach(letGoOfEdge);
  };
  const check = () => {
    const busy = BUSY.test(html.className);
    if (busy === wasBusy) return;
    wasBusy = busy;
    window.clearTimeout(timer);
    if (!busy) timer = window.setTimeout(settle, SETTLE_MS);
  };
  const observer = new MutationObserver(check);
  observer.observe(html, { attributes: true, attributeFilter: ["class"] });
  check();
  return () => {
    window.clearTimeout(timer);
    observer.disconnect();
  };
}
