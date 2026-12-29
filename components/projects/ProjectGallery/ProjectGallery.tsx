"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { ProjectMedia } from "@/components/media/ProjectMedia/ProjectMedia";
import type { ProjectEntry, ProjectMediaSlot } from "@/content/projects/types";
import {
  cancelGalleryFlight,
  dismissGhost,
  flyGhostTo,
  returnGalleryFlight,
  revealPageAfterFlight,
  takeGalleryFlight,
  type GalleryFlight,
} from "@/lib/gallery/flight";
import { DISSOLVE_ANIMATION } from "@/lib/mediaDissolve";
import { clamp } from "@/lib/gallery/physics";
import type { GalleryItemStage, GalleryStage, GalleryViewState } from "@/lib/gallery/stage";
import { SwipeReader } from "@/lib/gallery/swipeReader";
import { PROJECT_MEDIA_MOBILE_QUERY, PROJECT_STILL_IMAGE_SIZES } from "@/lib/projectMedia";
import { getLenis } from "@/lib/smoothScroll";
import { keepStatusBarClear } from "@/lib/statusBarColor";
import { ControlButton } from "./ControlButton";
import { GalleryMarks } from "./GalleryMarks";
import { useGalleryCue } from "./useGalleryCue";
import styles from "./ProjectGallery.module.scss";

const ZOOM_FACTOR = 1.5;
const TAP_MAX_MOVE_PX = 12;
/** A finger that rests longer is not tapping; a mouse button may be held as long as one likes. */
const TAP_MAX_MS = 450;
/** A finger that moved this far is dragging; the drag then starts from there, without a jump. */
const DRAG_SLOP_PX = 6;
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_PX = 36;
/** Trackpads and wheels: how much scrolling turns to the next item, and when a new swipe may start. */
const WHEEL_STEP_PX = 28;
/* A soft swipe that ends short of that still counts from here on. */
const WHEEL_SOFT_PX = 16;
const WHEEL_IDLE_MS = 130;
/* Before that much, a swipe has not shown whether it goes up and down or sideways. */
const WHEEL_AXIS_PX = 4;
/* A pan that has just run into the edge of a picture: too soon to have seen it and mean to go on. */
const WHEEL_EDGE_MS = 420;
const SCROLL_RESTORATION_WAIT_MS = 400;
/** Space between an opened item and the words above it, or the controls below it. */
const CONTROLS_GAP_PX = 20;
/** How far the letters of "back" reach below the middle of its line, as a share of the font size. */
const LETTER_FOOT = 0.35;
/** How much of the screen an arrow key moves a zoomed picture by. */
const KEY_PAN_RATIO = 0.25;
/** From this width up an opened item leaves a wider strip at each side. */
const MARKS_WIDE_PX = 1200;
/** How long a landed flight waits for the first item's real texture before handing over anyway. */
const FLIGHT_TEXTURE_WAIT_MS = 1500;
const FOCUS_ROOT_CLASS = "is-gallery-focus";
/** Room for the project toolbar's shadow once it has slid off the bottom of the screen. */
const TOOLBAR_SHADOW_PX = 56;

/**
 * An opened item has the screen to itself: the header slides off the top, the project toolbar off the
 * bottom, and the gallery's own controls take their place. Moved rather than faded, because glass loses its
 * blur inside anything that is not fully opaque. The styles are next to the overlay's in `globals.scss`.
 */
function setToolbarAway(away: boolean) {
  document.documentElement.classList.toggle(FOCUS_ROOT_CLASS, away);
  const toolbar = document.querySelector<HTMLElement>("[data-overlay-toolbar-slide]");
  if (!toolbar) return;
  toolbar.inert = away;
  const panel = toolbar.querySelector("section");
  if (!away || !panel) return;
  /* Where the panel rests, even when it is caught on its way back. */
  const shifted = new DOMMatrixReadOnly(getComputedStyle(toolbar).transform).m42;
  const top = panel.getBoundingClientRect().top - shifted;
  /* The window, not the viewport: on an iPhone the page also shows below that, behind the address bar. */
  const bottom = Math.max(window.innerHeight, window.outerHeight);
  toolbar.style.setProperty("--gallery-toolbar-exit-y", `${Math.max(0, bottom - top) + TOOLBAR_SHADOW_PX}px`);
}

const REST_VIEW: GalleryViewState = { focus: null, zoomed: false, zoomedFull: false };

/** On `html` while something lies over the page. */
const COVERED_CLASSES = ["is-overlay-open", "is-overlay-blur-closing", "is-nav-open"];

type GalleryMode = "pending" | "gl" | "dom";

type ProjectGalleryProps = {
  project: ProjectEntry;
};

type PointerState = {
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  startTime: number;
};

/** `closing`: the item goes back to the gallery unless a second tap comes in time. */
type Tap = { x: number; y: number; time: number; closing: boolean };

/** Times come from the events: a busy page hears of a tap late, and would take it for a long press. */
function isSecondTap(previous: Tap | null, x: number, y: number, time: number) {
  return (
    previous !== null
    && time - previous.time < DOUBLE_TAP_MS
    && Math.hypot(x - previous.x, y - previous.y) < DOUBLE_TAP_PX
  );
}

/** What the fingers on the focus layer are doing. A gesture never changes its mind halfway. */
type LayerGesture = "idle" | "pressed" | "page" | "view";

/** The middle of all fingers, and how far they are from it. */
function fingers(pointers: Map<number, PointerState>) {
  const all = [...pointers.values()];
  const x = all.reduce((sum, pointer) => sum + pointer.lastX, 0) / all.length;
  const y = all.reduce((sum, pointer) => sum + pointer.lastY, 0) / all.length;
  const spread = all.reduce((sum, pointer) => sum + Math.hypot(pointer.lastX - x, pointer.lastY - y), 0) / all.length;
  return { x, y, spread };
}

function subscribeMedia(query: string) {
  return (onChange: () => void) => {
    const mq = window.matchMedia(query);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  };
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeReducedMotion = subscribeMedia(REDUCED_MOTION_QUERY);
const subscribeMobile = subscribeMedia(PROJECT_MEDIA_MOBILE_QUERY);

function itemCssVars(media: ProjectMediaSlot, mobile: boolean): CSSProperties {
  const { width, height, tone } = mobile && media.mobile ? media.mobile : media.desktop;
  return {
    "--pm-w": String(width),
    "--pm-h": String(height),
    "--pm-ar": String(width / Math.max(1, height)),
    "--pm-tone": tone ? `url("${tone}")` : undefined,
  } as CSSProperties;
}

function itemLabel(project: ProjectEntry, media: ProjectMediaSlot, index: number) {
  return media.alt ?? `${project.title} visual ${index + 1}`;
}

/** Wait one frame so a texture that just uploaded has actually been drawn. */
function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

/** Wait until the element has finished coming in, along with everything in it. */
function fadesDone(element: HTMLElement) {
  const fades = element
    .getAnimations({ subtree: true })
    .filter((animation) => animation instanceof CSSTransition || animation.id === DISSOLVE_ANIMATION);
  return Promise.allSettled(fades.map((fade) => fade.finished));
}

/**
 * The project media as one WebGL slider: a bounded vertical column that bends at the screen edges,
 * with a focus mode in place of a separate viewer. The DOM keeps a box per item (layout, keyboard,
 * screen readers, and the plain gallery when WebGL is unavailable); the stage draws over those boxes.
 */
export function ProjectGallery({ project }: ProjectGalleryProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const focusLayerRef = useRef<HTMLDivElement | null>(null);
  const focusRootRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  const backRef = useRef<HTMLButtonElement | null>(null);
  const stageRef = useRef<GalleryStage | null>(null);
  const flightRef = useRef<GalleryFlight | null>(null);
  const focusHistoryRef = useRef(false);
  /** For the renderer's side, which is set up before `exitFocus` exists. */
  const exitFocusRef = useRef<() => void>(() => undefined);
  const openedAtRef = useRef<number | null>(null);
  const restorationTimerRef = useRef(0);
  /** Turning the phone rebuilds the gallery for the new layout; the open item opens again there. */
  const reopenRef = useRef<number | null>(null);
  const pointersRef = useRef(new Map<number, PointerState>());
  const gestureRef = useRef<LayerGesture>("idle");
  const lastTapRef = useRef<Tap | null>(null);
  const closeTimerRef = useRef(0);
  const pressRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const [mode, setMode] = useState<GalleryMode>("pending");
  const [firstDrawn, setFirstDrawn] = useState(false);
  /** The items' colours were on the page before the stage was ready to draw them. */
  const [tonesShown, setTonesShown] = useState(false);
  const [flightActive, setFlightActive] = useState(false);
  const [view, setView] = useState<GalleryViewState>(REST_VIEW);

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
  const mobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(PROJECT_MEDIA_MOBILE_QUERY).matches,
    () => false,
  );

  const media = project.media;
  const focusIndex = view.focus;
  const focused = focusIndex !== null;

  const cueZooming = useGalleryCue({
    enabled: mode === "gl" && !flightActive,
    stageRef,
    sectionRef,
    layerRef: focusLayerRef,
    gestureRef,
  });

  /* ---------------------------------------------------------------------------------------------
     Flight: claimed before paint, so the first item is never drawn twice under the ghost.
     --------------------------------------------------------------------------------------------- */
  useLayoutEffect(() => {
    const flight = takeGalleryFlight(project.slug);
    if (!flight) return undefined;
    flightRef.current = flight;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Taking the flight empties a one-shot store; must land before the first paint
    setFlightActive(true);
    revealPageAfterFlight();
    return () => {
      if (flightRef.current === flight) {
        flightRef.current = null;
        returnGalleryFlight(flight);
      }
    };
  }, [project.slug]);

  /* ---------------------------------------------------------------------------------------------
     Stage: loaded on demand, attached to this page's item boxes.
     --------------------------------------------------------------------------------------------- */
  useEffect(() => {
    let cancelled = false;
    let detachListeners: (() => void)[] = [];

    const fallBackToDom = () => {
      /* Without the stage there is no opened item, and no `back` to leave it with. */
      if (focusHistoryRef.current) exitFocusRef.current();
      setMode("dom");
      const flight = flightRef.current;
      if (flight) {
        dismissGhost(flight);
        flightRef.current = null;
        setFlightActive(false);
      }
      cancelGalleryFlight();
    };

    import("@/lib/gallery/stage")
      .then(({ getGalleryStage }) => {
        if (cancelled) return;
        const stage = getGalleryStage();
        const items = itemRefs.current
          .slice(0, media.length)
          .map((el, index) => (el ? { el, media: media[index] } : null))
          .filter((item): item is NonNullable<typeof item> => item !== null);
        if (!stage || items.length !== media.length) {
          fallBackToDom();
          return;
        }

        stageRef.current = stage;
        const flight = flightRef.current;
        const inPlace = !flight && Number(getComputedStyle(items[0].el, "::before").opacity) > 0;
        stage.attach(items, { mobile, reducedMotion, inPlace, flight: flight ? { clip: flight.clip } : undefined });
        setTonesShown(inPlace);
        setMode("gl");

        /* The page shows the first item until the stage can. Once visitors have seen the picture itself, it
           must not go back to a stand-in, so then the stage waits for its own copy and takes over unnoticed. */
        const handOver = async (awaited: boolean) => {
          stage.showItem(0, awaited);
          await nextFrame();
          if (!cancelled) setFirstDrawn(true);
        };
        const takeOverFirst = async (ready: GalleryItemStage) => {
          if (flightRef.current) return;
          const shown = items[0].el.querySelector<HTMLElement>("[data-ready='true']");
          if (shown && ready === "preview") return;
          if (shown) await fadesDone(shown);
          if (!cancelled) await handOver(!shown);
        };

        detachListeners = [
          stage.onChange((state) => {
            setView(state);
            /* Opened before all that: from here on only the stage can show it. */
            if (state.focus !== null && !flightRef.current) void handOver(!stage.isItemReady(0));
          }),
          stage.onFail(fallBackToDom),
          stage.onItemReady((index, ready) => {
            if (index === 0) void takeOverFirst(ready);
          }),
        ];
        if (stage.isItemReady(0)) void takeOverFirst("picture");
        const reopen = reopenRef.current;
        reopenRef.current = null;
        if (reopen !== null && focusHistoryRef.current) stage.setFocus(reopen);

        if (flight) {
          const target = stage.landingRect(0);
          if (!target) {
            dismissGhost(flight);
            flightRef.current = null;
            setFlightActive(false);
            stage.letOthersIn();
            void handOver(true);
            return;
          }
          const letOthersIn = () => {
            if (!cancelled) stage.letOthersIn();
          };
          flyGhostTo(flight, target, letOthersIn)
            .then(async () => {
              letOthersIn();
              const started = performance.now();
              while (!cancelled && !stage.isItemReady(0) && performance.now() - started < FLIGHT_TEXTURE_WAIT_MS) {
                await new Promise((resolve) => window.setTimeout(resolve, 50));
              }
              if (cancelled) return;
              await handOver(false);
              await nextFrame();
              if (cancelled) return;
              dismissGhost(flight);
              if (flightRef.current === flight) flightRef.current = null;
              setFlightActive(false);
            })
            .catch(() => undefined);
        }
      })
      .catch(() => {
        if (!cancelled) fallBackToDom();
      });

    return () => {
      cancelled = true;
      detachListeners.forEach((detach) => detach());
      if (stageRef.current) {
        reopenRef.current = stageRef.current.focus;
        stageRef.current.detach();
        stageRef.current = null;
      }
      setFirstDrawn(false);
      setTonesShown(false);
      setMode("pending");
      setView(REST_VIEW);
    };
  }, [media, mobile, reducedMotion]);

  /* The menu, About and the overview all mark `html`; none of them says so to the page below. */
  useEffect(() => {
    if (mode !== "gl") return undefined;
    const root = document.documentElement;
    const sync = () => stageRef.current?.setCovered(COVERED_CLASSES.some((name) => root.classList.contains(name)));
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    sync();
    return () => observer.disconnect();
  }, [mode]);

  /* ---------------------------------------------------------------------------------------------
     Focus mode
     --------------------------------------------------------------------------------------------- */

  /**
   * Keeps the stage's idea of the free screen area in step with the controls above and below it. Reads
   * their sizes rather than where they are: they only slide in once an item opens.
   */
  const syncInsets = useCallback(() => {
    const stage = stageRef.current;
    const controls = controlsRef.current;
    const back = backRef.current;
    if (!stage || !controls || !back) return;
    const top = back.offsetHeight / 2 + Number.parseFloat(getComputedStyle(back).fontSize) * LETTER_FOOT + CONTROLS_GAP_PX;
    const bottom = Number.parseFloat(getComputedStyle(controls).bottom) + controls.offsetHeight + CONTROLS_GAP_PX;
    /* With a mouse the strip at the side holds the marks; most screens are too low for it to cost any size. */
    const marks = window.innerWidth >= MARKS_WIDE_PX && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const side = window.innerWidth < 768 ? 12 : marks ? 64 : 32;
    focusLayerRef.current?.style.setProperty("--gallery-side", `${side}px`);
    stage.setInsets({ top, bottom, side });
  }, []);

  useEffect(() => {
    if (mode !== "gl") return undefined;
    syncInsets();
    window.addEventListener("resize", syncInsets);
    return () => window.removeEventListener("resize", syncInsets);
  }, [mode, syncInsets]);

  /**
   * The column in focus mode does not depend on the page's scroll position, so the page stays put
   * while stepping and moves once, unseen, right before closing: the item then has almost no way back.
   */
  const scrollPageToItem = useCallback((index: number) => {
    const el = itemRefs.current[index];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const lenis = getLenis();
    const limit = document.documentElement.scrollHeight - window.innerHeight;
    const center = stageRef.current?.focusCenter ?? window.innerHeight / 2;
    const target = clamp(window.scrollY + rect.top + rect.height / 2 - center, 0, limit);
    if (lenis) lenis.scrollTo(target, { force: true, immediate: true });
    else window.scrollTo({ top: target, behavior: "instant" });
    stageRef.current?.skipScroll();
  }, []);

  const enterFocus = useCallback(
    (index: number) => {
      const stage = stageRef.current;
      if (!stage || flightActive) return;
      syncInsets();
      openedAtRef.current = index;
      setToolbarAway(true);
      stage.setFocus(index);
      if (!focusHistoryRef.current) {
        const state = window.history.state;
        const base = state && typeof state === "object" ? state : {};
        /* Closing goes back in history, and the browser must not then undo the scroll made here. */
        window.clearTimeout(restorationTimerRef.current);
        window.history.scrollRestoration = "manual";
        window.history.pushState({ ...base, folioGalleryFocus: true }, "", window.location.href);
        focusHistoryRef.current = true;
      }
    },
    [flightActive, syncInsets],
  );

  const performExitFocus = useCallback(() => {
    const stage = stageRef.current;
    const current = stage?.focus ?? null;
    if (stage && current !== null) {
      const box = itemRefs.current[current]?.getBoundingClientRect();
      const offScreen = box !== undefined && (box.bottom < 0 || box.top > window.innerHeight);
      if (current !== openedAtRef.current || offScreen) scrollPageToItem(current);
      /* The viewer is about to go, and the item opened first may be far away by now. */
      const active = document.activeElement;
      if (focusRootRef.current?.contains(active) || active?.closest("[data-gallery-index]")) {
        itemRefs.current[current]?.querySelector("button")?.focus({ preventScroll: true });
      }
      stage.setFocus(null);
    }
    setToolbarAway(false);
    /* Safari puts the old scroll position back after `popstate`, so only hand this back once that is over. */
    window.clearTimeout(restorationTimerRef.current);
    restorationTimerRef.current = window.setTimeout(() => {
      window.history.scrollRestoration = "auto";
    }, SCROLL_RESTORATION_WAIT_MS);
    window.clearTimeout(closeTimerRef.current);
    pointersRef.current.clear();
    gestureRef.current = "idle";
  }, [scrollPageToItem]);

  const exitFocus = useCallback(() => {
    if (focusHistoryRef.current) {
      focusHistoryRef.current = false;
      window.history.back();
      return;
    }
    performExitFocus();
  }, [performExitFocus]);

  const stepFocus = useCallback(
    (direction: -1 | 1) => {
      const stage = stageRef.current;
      const current = stage?.focus;
      if (!stage || current === null || current === undefined) return;
      const next = current + direction;
      if (next < 0 || next >= media.length) return;
      stage.setFocus(next);
    },
    [media.length],
  );

  useEffect(() => {
    exitFocusRef.current = exitFocus;
  }, [exitFocus]);

  /* Keyboard and screen reader go along into the viewer. */
  useEffect(() => {
    if (focused) focusLayerRef.current?.focus({ preventScroll: true });
  }, [focused]);

  useEffect(() => {
    const onPopState = () => {
      if (!focusHistoryRef.current && stageRef.current?.focus === null) return;
      focusHistoryRef.current = false;
      performExitFocus();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [performExitFocus]);

  useEffect(
    () => () => {
      setToolbarAway(false);
      window.clearTimeout(restorationTimerRef.current);
      window.clearTimeout(closeTimerRef.current);
      window.history.scrollRestoration = "auto";
    },
    [],
  );

  /* Keyboard while focused. */
  useEffect(() => {
    if (!focused) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable='true']")) return;
      if (document.documentElement.classList.contains("is-overlay-open")) return;
      /* On one of the gallery's own buttons, Space presses that button. */
      if (event.key === " " && target instanceof Element && focusRootRef.current?.contains(target.closest("button"))) return;
      const stage = stageRef.current;
      /* Arrows look around a zoomed picture first; from its edge, a new press moves on to the next item. */
      const arrow = (direction: -1 | 1) => {
        if (!stage?.viewState().zoomed) stepFocus(direction);
        else if (!stage.atEdge(direction)) stage.panBy(0, -direction * window.innerHeight * KEY_PAN_RATIO, true);
        else if (!event.repeat) stepFocus(direction);
      };
      switch (event.key) {
        case "ArrowUp":
          event.preventDefault();
          arrow(-1);
          break;
        case "ArrowDown":
          event.preventDefault();
          arrow(1);
          break;
        case "ArrowLeft":
        case "ArrowRight":
          if (!stage?.viewState().zoomed) return;
          event.preventDefault();
          stage.panBy((event.key === "ArrowLeft" ? 1 : -1) * window.innerWidth * KEY_PAN_RATIO, 0, true);
          break;
        case "PageUp":
          event.preventDefault();
          stepFocus(-1);
          break;
        case "Home":
        case "End":
          event.preventDefault();
          stage?.setFocus(event.key === "Home" ? 0 : media.length - 1);
          break;
        case "Tab": {
          /* Round and round in the viewer: the page behind it is not there to be used. */
          const stops = Array.from(focusRootRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? []).filter(
            (stop) => stop.tabIndex >= 0 && getComputedStyle(stop).visibility === "visible",
          );
          const at = stops.findIndex((stop) => stop === document.activeElement);
          if (at >= 0 && (event.shiftKey ? at > 0 : at < stops.length - 1)) return;
          event.preventDefault();
          stops.at(event.shiftKey ? -1 : 0)?.focus();
          break;
        }
        case "PageDown":
        case " ":
          event.preventDefault();
          stepFocus(1);
          break;
        case "+":
        case "=":
          event.preventDefault();
          cueZooming(ZOOM_FACTOR);
          stage?.zoomBy(ZOOM_FACTOR);
          break;
        case "-":
        case "_":
          event.preventDefault();
          cueZooming(1 / ZOOM_FACTOR);
          stage?.zoomBy(1 / ZOOM_FACTOR);
          break;
        case "0":
          event.preventDefault();
          stage?.resetView();
          break;
        case "Escape":
          event.preventDefault();
          exitFocus();
          break;
        default:
          break;
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [cueZooming, exitFocus, focused, media.length, stepFocus]);

  useEffect(keepStatusBarClear, []);

  /*
   * Wheel while focused. Pinching on a trackpad zooms at the cursor. Scrolling pans a zoomed picture,
   * or pulls the column along until it is clear that the next item is wanted. One swipe is one item, up,
   * down or sideways: what a trackpad keeps sending afterwards is ignored until the next swipe begins.
   * A zoomed picture stops at its edge in the same way: only a new push from there moves on.
   */
  useEffect(() => {
    const root = focusRootRef.current;
    if (!focused || !root) return undefined;
    const reader = new SwipeReader();
    /* Of the running swipe: how far it went before it moved on, and along which axis it is read. */
    let pulled = { x: 0, y: 0 };
    let axis: "x" | "y" | null = null;
    let active: "page" | "view" | null = null;
    /* It has moved on: the rest of it is momentum. */
    let done = false;
    let idleTimer = 0;
    /* Of the running push over a zoomed picture: how far it went, and which edges it began at. */
    let push = { x: 0, y: 0, fromTop: false, fromBottom: false };
    let pannedAt = -Infinity;

    /* Lets go at rest (`Infinity`: long after the last movement); whether to step is decided below. */
    const letGo = () => {
      window.clearTimeout(idleTimer);
      const stage = stageRef.current;
      if (active === "page") stage?.endPageDrag(Infinity);
      if (active === "view") stage?.endView(performance.now());
      active = null;
    };
    const forget = () => {
      pulled = { x: 0, y: 0 };
      axis = null;
    };
    const step = (direction: 1 | -1) => {
      letGo();
      forget();
      done = true;
      stepFocus(direction);
    };
    /* A wheel never says it has stopped, so a pause stands in for lifting the finger. */
    const rest = () => {
      const travel = axis ? pulled[axis] : 0;
      if (Math.abs(travel) >= WHEEL_SOFT_PX) step(travel > 0 ? 1 : -1);
      letGo();
      forget();
    };
    const restSoon = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(rest, WHEEL_IDLE_MS);
    };
    const hold = (kind: "page" | "view", stage: GalleryStage) => {
      if (active === kind) return;
      letGo();
      active = kind;
      if (kind === "page") stage.beginPageDrag();
      else stage.beginView();
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const stage = stageRef.current;
      if (!stage || gestureRef.current !== "idle") return;
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      const dx = event.deltaX * scale;
      const dy = event.deltaY * scale;
      const now = performance.now();

      if (event.ctrlKey) {
        const factor = Math.exp(-clamp(dy, -60, 60) * 0.01);
        cueZooming(factor);
        /* A trackpad sends many small steps, already smooth; a mouse wheel sends big ones that need easing. */
        reader.reset();
        forget();
        if (Math.abs(dy) < 40) {
          hold("view", stage);
          restSoon();
          stage.moveView(factor, event.clientX, event.clientY, event.clientX, event.clientY, now);
        } else {
          letGo();
          stage.zoomBy(factor, event.clientX, event.clientY);
        }
        return;
      }

      const begins = reader.read(dx, dy, event.timeStamp);
      if (begins) done = false;
      /* Fingers that spread a little on their way into a swipe: settle that first, it is no zoom. */
      if (active === "view") letGo();

      if (stage.zoomed) {
        const direction = dy > 0 ? 1 : -1;
        if (begins) {
          const settled = now - pannedAt > WHEEL_EDGE_MS;
          push = { x: 0, y: 0, fromTop: settled && stage.atEdge(-1), fromBottom: settled && stage.atEdge(1) };
        }
        push.x += dx;
        push.y += dy;
        const onwards =
          (direction > 0 ? push.fromBottom : push.fromTop) && stage.atEdge(direction) && Math.abs(push.y) > Math.abs(push.x);
        if (!onwards) {
          letGo();
          forget();
          if (stage.panBy(-dx, -dy, Math.abs(dy) >= 90)) pannedAt = now;
          return;
        }
      }
      if (done) return;

      pulled.x += dx;
      pulled.y += dy;
      if (!axis && Math.max(Math.abs(pulled.x), Math.abs(pulled.y)) > WHEEL_AXIS_PX) {
        axis = Math.abs(pulled.x) > Math.abs(pulled.y) ? "x" : "y";
      }
      const travel = axis ? pulled[axis] : 0;
      if (Math.abs(travel) >= WHEEL_STEP_PX) {
        step(travel > 0 ? 1 : -1);
        return;
      }
      /* Still on its way from the swipe before: let it run, and only turn it to the next item. */
      if (active === "page" || !stage.moving) {
        hold("page", stage);
        if (axis) stage.dragPage(-(axis === "x" ? dx : dy), now);
      }
      restSoon();
    };

    /* Safari on a Mac reports trackpad pinches as its own gesture events instead of ctrl + wheel. */
    let lastScale = 1;
    const onGesture = (event: Event) => {
      if (pointersRef.current.size > 0) return;
      event.preventDefault();
      const stage = stageRef.current;
      const { scale, clientX, clientY } = event as Event & { scale: number; clientX: number; clientY: number };
      const now = performance.now();
      if (event.type === "gesturestart") {
        lastScale = 1;
        stage?.beginView();
      } else if (event.type === "gesturechange") {
        stage?.moveView(scale / lastScale, clientX, clientY, clientX, clientY, now);
        cueZooming(scale / lastScale);
        lastScale = scale;
      } else {
        stage?.endView(now);
      }
    };

    root.addEventListener("wheel", onWheel, { passive: false });
    const gestureEvents = ["gesturestart", "gesturechange", "gestureend"];
    gestureEvents.forEach((type) => root.addEventListener(type, onGesture, { passive: false }));
    return () => {
      letGo();
      root.removeEventListener("wheel", onWheel);
      gestureEvents.forEach((type) => root.removeEventListener(type, onGesture));
    };
  }, [cueZooming, focused, stepFocus]);

  /* ---------------------------------------------------------------------------------------------
     Pointer
     --------------------------------------------------------------------------------------------- */

  /** Rest mode: a tap on a plane focuses it. Picking uses the bent geometry, not the boxes. */
  const handleGalleryPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pressRef.current = { x: event.clientX, y: event.clientY, time: performance.now() };
  };

  const handleGalleryClick = (event: ReactMouseEvent<HTMLElement>) => {
    if (mode !== "gl" || focused) return;
    const press = pressRef.current;
    pressRef.current = null;
    if (press) {
      const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
      if (moved > TAP_MAX_MOVE_PX) return;
    }
    const stage = stageRef.current;
    const fromKeyboard = event.detail === 0;
    const button = (event.target as HTMLElement).closest<HTMLElement>("[data-gallery-index]");
    const index = fromKeyboard
      ? Number(button?.dataset.galleryIndex ?? NaN)
      : stage?.pick(event.clientX, event.clientY) ?? Number(button?.dataset.galleryIndex ?? NaN);
    if (!Number.isInteger(index)) return;
    event.preventDefault();
    if (!fromKeyboard) {
      /* The second half of a double click that has just closed the item must not open it again. */
      const second = isSecondTap(lastTapRef.current, event.clientX, event.clientY, event.timeStamp);
      lastTapRef.current = { x: event.clientX, y: event.clientY, time: event.timeStamp, closing: false };
      if (second) return;
    }
    enterFocus(index);
  };

  const handleItemKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const index = Number(event.currentTarget.dataset.galleryIndex);
    if (!Number.isInteger(index) || mode !== "gl") return;
    event.preventDefault();
    if (!focused) enterFocus(index);
  };

  /*
   * Focus mode: one finger swipes between items, or moves a zoomed picture and, from its edge, on to the
   * next item; two fingers zoom and move. A mouse button drags like one finger.
   *
   * Every finger movement goes straight to the stage, never through React.
   */
  const handleLayerPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button")) return;
    event.preventDefault();
    const stage = stageRef.current;
    const pointers = pointersRef.current;
    if (!stage || pointers.size >= 2) return;
    window.clearTimeout(closeTimerRef.current);
    stage.lean(false);
    pointers.set(event.pointerId, {
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      startTime: event.timeStamp,
    });
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* The browser may already have cancelled this touch. */
    }
    if (pointers.size === 2) {
      stage.beginView();
      gestureRef.current = "view";
    } else if (stage.moving) {
      /* A finger put down on a moving column or picture catches it. */
      gestureRef.current = stage.zoomed ? "view" : "page";
      if (stage.zoomed) stage.beginView(event.timeStamp);
      else stage.beginPageDrag();
    } else {
      gestureRef.current = "pressed";
    }
  };

  const handleLayerPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current;
    const pointer = pointers.get(event.pointerId);
    const stage = stageRef.current;
    if (!stage || !pointer) return;

    if (gestureRef.current === "pressed") {
      const travelX = event.clientX - pointer.startX;
      const travelY = event.clientY - pointer.startY;
      const travel = Math.hypot(travelX, travelY);
      if (travel < DRAG_SLOP_PX) return;
      if (stage.zoomed) {
        stage.beginView(pointer.startTime);
        gestureRef.current = "view";
      } else {
        stage.beginPageDrag(pointer.startTime);
        gestureRef.current = "page";
      }
      /* Only the slop is lost: a busy phone can report a whole swipe as this one movement. */
      pointer.lastX = pointer.startX + (travelX / travel) * DRAG_SLOP_PX;
      pointer.lastY = pointer.startY + (travelY / travel) * DRAG_SLOP_PX;
    }

    const before = fingers(pointers);
    const dy = event.clientY - pointer.lastY;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    if (gestureRef.current === "page") {
      stage.dragPage(dy, event.timeStamp);
    } else if (gestureRef.current === "view") {
      const after = fingers(pointers);
      const scale = pointers.size > 1 ? after.spread / Math.max(1, before.spread) : null;
      stage.moveView(scale, before.x, before.y, after.x, after.y, event.timeStamp);
    }
  };

  const handleLayerPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current;
    const pointer = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }
    }
    const stage = stageRef.current;
    if (!pointer || !stage) return;
    if (pointers.size > 0) {
      /* The finger that stays down after a pinch keeps moving the picture. */
      if (gestureRef.current === "view") stage.beginView();
      return;
    }

    const gesture = gestureRef.current;
    gestureRef.current = "idle";
    if (gesture === "page") {
      stage.endPageDrag(event.timeStamp);
      return;
    }
    if (gesture === "view") {
      stage.endView(event.timeStamp);
      return;
    }
    const mouse = event.pointerType === "mouse";
    if (event.type === "pointercancel" || (!mouse && event.timeStamp - pointer.startTime > TAP_MAX_MS)) return;

    /*
     * A tap on the item above or below opens it. Anywhere else a tap goes one step back: from a zoomed
     * picture to the whole one, from there to the gallery. Two
     * taps zoom in instead, so a finger's tap on the whole picture waits a moment for a second one.
     * A mouse does not wait: it has the wheel and the buttons for zooming.
     */
    const { clientX: x, clientY: y, timeStamp: time } = event;
    const previous = lastTapRef.current;
    if (isSecondTap(previous, x, y, time)) {
      lastTapRef.current = null;
      if (previous?.closing) stage.zoomInAt(x, y);
      return;
    }
    const under = stage.pick(x, y);
    if (under !== null && under !== stage.focus) {
      lastTapRef.current = { x, y, time, closing: false };
      stage.setFocus(under);
      return;
    }
    const onItem = under !== null;
    /* Where the zoom is heading, not where it is: a picture still on its way out counts as whole. */
    const { zoomed } = stage.viewState();
    const closing = onItem && !zoomed && !mouse;
    lastTapRef.current = { x, y, time, closing };
    if (onItem && zoomed) stage.resetView();
    else if (closing) {
      stage.lean(true);
      closeTimerRef.current = window.setTimeout(exitFocus, DOUBLE_TAP_MS);
    } else exitFocus();
  };

  /* ---------------------------------------------------------------------------------------------
     Render
     --------------------------------------------------------------------------------------------- */

  const glMode = mode === "gl";
  const showDomMedia = (index: number) => {
    if (mode === "dom") return true;
    if (index !== 0 || flightActive) return false;
    return !(glMode && firstDrawn);
  };

  const hasPrevious = focusIndex !== null && focusIndex > 0;
  const hasNext = focusIndex !== null && focusIndex < media.length - 1;

  return (
    <>
      <section
        ref={sectionRef}
        className={styles.gallery}
        data-project-gallery="true"
        data-mode={mode}
        data-tones={tonesShown ? "true" : undefined}
        data-focused={focused ? "true" : undefined}
        aria-label={`${project.title} gallery`}
        onPointerDown={handleGalleryPointerDown}
        onClick={handleGalleryClick}
      >
        {media.map((item, index) => {
          const label = itemLabel(project, item, index);
          return (
            <figure
              key={`${item.desktop.src}-${index}`}
              ref={(node) => {
                itemRefs.current[index] = node;
              }}
              className={styles.item}
              data-portrait={item.desktop.height / item.desktop.width >= 1.25 ? "true" : undefined}
              style={itemCssVars(item, mobile)}
            >
              {showDomMedia(index) ? (
                <ProjectMedia
                  media={item}
                  alt={label}
                  className={styles.itemMedia}
                  fill
                  fit="contain"
                  sizes={PROJECT_STILL_IMAGE_SIZES}
                  imagePreload={index === 0}
                  loading={index < 2 ? "eager" : "lazy"}
                />
              ) : null}
              <button
                type="button"
                className={styles.itemButton}
                data-gallery-index={index}
                aria-label={glMode ? `View ${label}` : label}
                tabIndex={glMode && !focused ? 0 : -1}
                disabled={!glMode}
                onKeyDown={handleItemKeyDown}
              />
              <figcaption className="sr-only">{label}</figcaption>
            </figure>
          );
        })}
      </section>

      {/* In the body, not here: the ink of `back` turns against what is behind it, and that only reaches as far as
          the layer it is in. */}
      {glMode
        ? createPortal(
            <div
              ref={focusRootRef}
              className={styles.focusRoot}
              role={focused ? "dialog" : undefined}
              aria-modal={focused ? "true" : undefined}
              aria-label={focused ? `${project.title} media viewer` : undefined}
            >
              <div
                ref={focusLayerRef}
                className={styles.focusLayer}
                tabIndex={-1}
                data-active={focused ? "true" : undefined}
                aria-hidden={focused ? undefined : true}
                onPointerDown={focused ? handleLayerPointerDown : undefined}
                onPointerMove={focused ? handleLayerPointerMove : undefined}
                onPointerUp={focused ? handleLayerPointerUp : undefined}
                onPointerCancel={focused ? handleLayerPointerUp : undefined}
              >
                <div
                  ref={controlsRef}
                  className={styles.controls}
                  data-gallery-controls="true"
                  data-visible={focused ? "true" : undefined}
                >
                  <div className={styles.controlGroup} role="group" aria-label="Media zoom controls">
                    <ControlButton
                      label="Zoom out media"
                      motion="shrink"
                      open={focused}
                      spent={!view.zoomed}
                      onClick={() => stageRef.current?.zoomBy(1 / ZOOM_FACTOR)}
                    >
                      −
                    </ControlButton>
                    <ControlButton
                      label="Reset media zoom and position"
                      open={focused}
                      spent={!view.zoomed}
                      onClick={() => stageRef.current?.resetView()}
                    >
                      reset
                    </ControlButton>
                    <ControlButton
                      label="Zoom in media"
                      motion="grow"
                      open={focused}
                      spent={view.zoomedFull}
                      onClick={() => stageRef.current?.zoomBy(ZOOM_FACTOR)}
                    >
                      +
                    </ControlButton>
                  </div>
                  <div
                    className={styles.controlGroup}
                    role="group"
                    aria-label="Media navigation controls"
                  >
                    <ControlButton
                      label="View previous media"
                      motion="up"
                      open={focused}
                      spent={!hasPrevious}
                      onClick={() => stepFocus(-1)}
                    >
                      ↑
                    </ControlButton>
                    <ControlButton
                      label="View next media"
                      motion="down"
                      open={focused}
                      spent={!hasNext}
                      onClick={() => stepFocus(1)}
                    >
                      ↓
                    </ControlButton>
                  </div>
                </div>
                <GalleryMarks
                  media={media}
                  labels={media.map((item, index) => itemLabel(project, item, index))}
                  current={focusIndex}
                  zoomed={view.zoomed}
                  reducedMotion={reducedMotion}
                  stageRef={stageRef}
                  onPick={(index) => stageRef.current?.setFocus(index)}
                />
                <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
                  {focused ? `Media ${(focusIndex ?? 0) + 1} of ${media.length}` : ""}
                </p>
              </div>
              <p className={styles.position} data-visible={focused ? "true" : undefined} aria-hidden="true">
                {String((focusIndex ?? 0) + 1).padStart(2, "0")} / {String(media.length).padStart(2, "0")}
              </p>
              <button
                ref={backRef}
                type="button"
                className={styles.backButton}
                data-gallery-controls="true"
                data-visible={focused ? "true" : undefined}
                disabled={!focused}
                aria-label="Back to the gallery"
                onClick={exitFocus}
              >
                <span className={styles.backLabel}>back</span>
              </button>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
