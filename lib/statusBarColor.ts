/**
 * Safari on an iPhone paints the area behind the clock in one flat colour while something with a background is
 * stuck to the top edge. It goes on doing so for as long as that same element is there, even once nothing is
 * painted any more: after the header's strip on another page, or after a menu. So for two frames a copy
 * stands in for the header, which makes Safari look again.
 */
function letGoOfStatusBar(header: HTMLElement) {
  const focused = document.activeElement;
  const copy = header.cloneNode(true) as HTMLElement;
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  header.after(copy);
  header.style.setProperty("display", "none");
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      header.style.removeProperty("display");
      copy.remove();
      if (focused instanceof HTMLElement && header.contains(focused)) focused.focus({ preventScroll: true });
    });
  });
}

/** On `html` while a page is on its way in, or something covers it. */
const BUSY = /(^|\s)(route-pending|route-entering|page-fading|is-loading|is-nav-open|is-overlay-\S+)(\s|$)/;
const SETTLE_MS = 120;

/** For a page that runs up behind the clock: call it when that page is there. Returns what stops it. */
export function keepStatusBarClear() {
  if (!CSS.supports("-webkit-touch-callout", "none")) return undefined;
  const html = document.documentElement;
  let timer = 0;
  let wasBusy = true;
  const settle = () => {
    const header = document.querySelector<HTMLElement>('[data-app-navbar="true"]');
    if (!header) return;
    /* Still sliding back in, which taking it out would cut short. */
    if (header.getAnimations({ subtree: true }).some((animation) => animation.playState === "running")) {
      timer = window.setTimeout(settle, SETTLE_MS);
      return;
    }
    letGoOfStatusBar(header);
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
