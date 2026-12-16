import { allowNavigatorRoutePrefetch } from "@/lib/allowNavigatorRoutePrefetch";

type RoutePrefetcher = { prefetch: (href: string) => void };

/* Next keeps a static prefetch for five minutes. Inside that window asking again is a no-op, so the
   request is skipped here too; past it the route is asked for again instead of going stale. */
const ROUTE_WARM_TTL_MS = 4 * 60 * 1000;
/** No route answered at all (offline, already cached, prefetch unavailable): stop waiting. */
const FIRST_RESPONSE_TIMEOUT_MS = 2000;
/** Route data stopped arriving for this long: the warm-up is over. Stretched on slow connections. */
const QUIET_MS = 250;
/** Never keep videos back longer than this, whatever the network is doing. */
const MAX_HOLD_MS = 4000;

const warmedAt = new Map<string, number>();

/** Prefetch a route unless it was warmed recently. Returns whether a request was issued. */
export function prefetchRoute(router: RoutePrefetcher, href: string) {
  const at = warmedAt.get(href);
  if (at !== undefined && performance.now() - at < ROUTE_WARM_TTL_MS) {
    return false;
  }

  if (!allowNavigatorRoutePrefetch()) {
    return false;
  }

  warmedAt.set(href, performance.now());
  router.prefetch(href);
  return true;
}

/*
 * Video hold.
 *
 * A page's route data is a few kilobytes and a clip is megabytes, and they share one connection: once
 * a clip is downloading, a route request sent after it waits behind it (seconds on an ordinary
 * connection), and the click that needs it waits too. So while a warm-up is in flight, `ProjectMedia`
 * keeps its posters up and requests no new video. Clips that already started are left alone.
 */
let videoHolds = 0;
const videoHoldSubscribers = new Set<() => void>();

function changeVideoHolds(delta: number) {
  videoHolds += delta;
  videoHoldSubscribers.forEach((subscriber) => subscriber());
}

export function subscribeVideoHold(onChange: () => void) {
  videoHoldSubscribers.add(onChange);
  return () => {
    videoHoldSubscribers.delete(onChange);
  };
}

export function videoHoldSnapshot() {
  return videoHolds > 0;
}

export function videoHoldServerSnapshot() {
  return false;
}

function isRouteDataFor(paths: Set<string>, resourceUrl: string) {
  let url: URL;
  try {
    url = new URL(resourceUrl, window.location.href);
  } catch {
    return null;
  }

  if (url.origin !== window.location.origin) {
    return null;
  }

  const isRouteData = url.searchParams.has("_rsc") || url.pathname.endsWith(".rsc");
  if (!isRouteData) {
    return null;
  }

  for (const path of paths) {
    if (url.pathname === path || url.pathname.startsWith(`${path}.`)) {
      return path;
    }
  }

  return null;
}

/**
 * Prefetch `hrefs` now and hold new videos back until their data has landed, so a later click on any
 * of them needs no network. Returns a release for the hold (call it on unmount).
 */
export function warmRoutes(router: RoutePrefetcher, hrefs: string[]) {
  const issued = hrefs.filter((href) => prefetchRoute(router, href));

  /* `router.prefetch` does nothing in development, so there is nothing to wait for there. */
  if (
    issued.length === 0 ||
    process.env.NODE_ENV !== "production" ||
    typeof PerformanceObserver === "undefined"
  ) {
    return () => undefined;
  }

  const paths = new Set(issued);
  const unanswered = new Set(issued);
  let released = false;
  let quietTimer = 0;
  let capTimer = 0;

  const release = () => {
    if (released) {
      return;
    }

    released = true;
    observer.disconnect();
    window.clearTimeout(quietTimer);
    window.clearTimeout(capTimer);
    changeVideoHolds(-1);
  };

  const waitForQuiet = (ms: number) => {
    window.clearTimeout(quietTimer);
    quietTimer = window.setTimeout(release, ms);
  };

  /* Each route arrives as several small requests whose count is not known up front, and only finished
     ones are reported. So: every route has answered at least once, then nothing more for a beat. */
  const observer = new PerformanceObserver((list) => {
    /* How long the answers that just came in took: the pace of the connection right now. The first
       ones share the line with the page's own scripts and fonts and say little about what follows. */
    let latestMs = -1;

    list.getEntries().forEach((entry) => {
      const path = isRouteDataFor(paths, entry.name);
      if (!path) {
        return;
      }

      unanswered.delete(path);
      latestMs = Math.max(latestMs, entry.duration);
    });

    if (latestMs >= 0) {
      waitForQuiet(unanswered.size > 0 ? FIRST_RESPONSE_TIMEOUT_MS : Math.max(QUIET_MS, latestMs * 1.5));
    }
  });

  try {
    observer.observe({ type: "resource" });
  } catch {
    return () => undefined;
  }

  changeVideoHolds(1);
  waitForQuiet(FIRST_RESPONSE_TIMEOUT_MS);
  capTimer = window.setTimeout(release, MAX_HOLD_MS);

  return release;
}
