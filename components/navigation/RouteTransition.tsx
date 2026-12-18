"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { galleryFlightRouteCommitted } from "@/lib/gallery/flight";
import { watchLinkUnderlineLoading } from "@/lib/linkUnderlineLoading";
import { setRoutePending } from "@/lib/useNavigationFlightLock";
import { recordPathOnScreen } from "@/lib/workReturn";

const ROUTE_ENTER_CLASS = "route-entering";
/** Keep in sync with the `route-enter` animation duration in AppShell.module.scss. */
const ROUTE_ENTER_MS = 360;

/**
 * Client-only route chrome: clears the pending dim and plays a short fade on `<main>` after an
 * in-app navigation commits. Never runs on the first paint, so server HTML stays fully visible.
 */
export function RouteTransition() {
  const pathname = usePathname();
  const previousPathnameRef = useRef(pathname);

  useEffect(() => watchLinkUnderlineLoading(), []);

  useEffect(() => {
    recordPathOnScreen(pathname);
    galleryFlightRouteCommitted(pathname);
  }, [pathname]);

  useEffect(() => {
    /* Back/forward supersedes any pushed route; the popstate target may even be the current path. */
    const onPopState = () => setRoutePending(null);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (previousPathnameRef.current === pathname) {
      return;
    }

    previousPathnameRef.current = pathname;
    const html = document.documentElement;
    const main = document.querySelector<HTMLElement>("main[data-app-main]");
    const dimmed = main ? Number.parseFloat(getComputedStyle(main).opacity) : Number.NaN;
    html.style.setProperty("--route-enter-from", String(Number.isFinite(dimmed) ? dimmed : 0.4));
    setRoutePending(null);
    /* The dim is a CSS transition; once the enter animation takes over `opacity` the browser no longer
       cancels it, so it keeps running underneath and shows through (a half-dimmed page that then snaps
       back) the moment the animation is removed. End it here, where the enter fade picks up from it. */
    main?.getAnimations().forEach((animation) => {
      if (animation instanceof CSSTransition && animation.transitionProperty === "opacity") {
        animation.cancel();
      }
    });
    html.classList.add(ROUTE_ENTER_CLASS);

    const timeout = window.setTimeout(() => {
      html.classList.remove(ROUTE_ENTER_CLASS);
    }, ROUTE_ENTER_MS);

    return () => {
      window.clearTimeout(timeout);
      html.classList.remove(ROUTE_ENTER_CLASS);
    };
  }, [pathname]);

  return null;
}
