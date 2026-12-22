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
import type { GalleryStage, GalleryViewState } from "@/lib/gallery/stage";
import { PROJECT_MEDIA_MOBILE_QUERY, PROJECT_STILL_IMAGE_SIZES } from "@/lib/projectMedia";
import { getLenis } from "@/lib/smoothScroll";
import styles from "./ProjectGallery.module.scss";

const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.35;
const TAP_MAX_MOVE_PX = 12;
const TAP_MAX_MS = 450;
const SWIPE_DISTANCE_PX = 56;
const SWIPE_VELOCITY_PX_PER_MS = 0.45;
const WHEEL_STEP_THRESHOLD = 48;
const WHEEL_STEP_COOLDOWN_MS = 720;
const FOCUS_SCROLL_DURATION_S = 0.9;
/** How long a landed flight waits for the first item's real texture before handing over anyway. */
const FLIGHT_TEXTURE_WAIT_MS = 1500;
const FOCUS_ROOT_CLASS = "is-gallery-focus";

type GalleryMode = "pending" | "gl" | "dom";

type ProjectGalleryProps = {
  project: ProjectEntry;
};

type PointerState = {
  id: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  startTime: number;
  moved: boolean;
};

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
  const { width, height } = mobile && media.mobile ? media.mobile : media.desktop;
  return {
    "--pm-w": String(width),
    "--pm-h": String(height),
    "--pm-ar": String(width / Math.max(1, height)),
  } as CSSProperties;
}

function itemLabel(project: ProjectEntry, media: ProjectMediaSlot, index: number) {
  return media.alt ?? `${project.title} visual ${index + 1}`;
}

/** Wait one frame so a texture that just uploaded has actually been drawn. */
function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

/**
 * The project media as one WebGL slider: a bounded vertical column that bends at the screen edges,
 * with a focus mode in place of a separate viewer. The DOM keeps a box per item (layout, keyboard,
 * screen readers, and the plain gallery when WebGL is unavailable); the stage draws over those boxes.
 */
export function ProjectGallery({ project }: ProjectGalleryProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<GalleryStage | null>(null);
  const flightRef = useRef<GalleryFlight | null>(null);
  const focusHistoryRef = useRef(false);
  const pointersRef = useRef(new Map<number, PointerState>());
  const pinchRef = useRef<{ distance: number; zoom: number } | null>(null);
  const wheelRef = useRef({ accumulated: 0, lockedUntil: 0 });
  const pressRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const [mode, setMode] = useState<GalleryMode>("pending");
  const [firstDrawn, setFirstDrawn] = useState(false);
  const [flightActive, setFlightActive] = useState(false);
  const [view, setView] = useState<GalleryViewState>({ focus: null, zoom: 1, hasPan: false });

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
        stage.attach(items, { mobile, reducedMotion, holdFirst: Boolean(flight) });
        setMode("gl");

        detachListeners = [
          stage.onChange((state) => setView(state)),
          stage.onFail(fallBackToDom),
          stage.onItemReady((index) => {
            if (index === 0) {
              nextFrame().then(() => {
                if (!cancelled) setFirstDrawn(true);
              });
            }
          }),
        ];
        if (stage.isItemReady(0)) {
          nextFrame().then(() => {
            if (!cancelled) setFirstDrawn(true);
          });
        }

        if (flight) {
          const target = stage.landingRect(0);
          if (!target) {
            dismissGhost(flight);
            flightRef.current = null;
            setFlightActive(false);
            stage.showItem(0);
            return;
          }
          flyGhostTo(flight, target)
            .then(async () => {
              const started = performance.now();
              while (!cancelled && !stage.isItemReady(0) && performance.now() - started < FLIGHT_TEXTURE_WAIT_MS) {
                await new Promise((resolve) => window.setTimeout(resolve, 50));
              }
              if (cancelled) return;
              stage.showItem(0);
              await nextFrame();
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
        stageRef.current.detach();
        stageRef.current = null;
      }
      setFirstDrawn(false);
      setMode("pending");
      setView({ focus: null, zoom: 1, hasPan: false });
    };
  }, [media, mobile, reducedMotion]);

  /* ---------------------------------------------------------------------------------------------
     Focus mode
     --------------------------------------------------------------------------------------------- */

  /** Keeps the stage's idea of the free screen area in step with the header and the controls. */
  const syncInsets = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const header = document.querySelector<HTMLElement>("[data-app-navbar]");
    const top = (header?.getBoundingClientRect().bottom ?? 72) + 12;
    /* Controls ride just above the project toolbar's visible bar, whatever its layout. */
    const toolbarPanel = document.querySelector<HTMLElement>("[data-overlay-toolbar-slide] section");
    const controls = controlsRef.current;
    if (controls && toolbarPanel) {
      const panelTop = toolbarPanel.getBoundingClientRect().top;
      controls.style.bottom = `${Math.max(12, window.innerHeight - panelTop + 12)}px`;
    }
    const controlsTop = controls?.getBoundingClientRect().top ?? window.innerHeight - 140;
    const bottom = Math.max(48, window.innerHeight - controlsTop + 14);
    const side = window.innerWidth < 768 ? 12 : 32;
    stage.setInsets({ top, bottom, side });
  }, []);

  useEffect(() => {
    if (mode !== "gl") return undefined;
    syncInsets();
    window.addEventListener("resize", syncInsets);
    return () => window.removeEventListener("resize", syncInsets);
  }, [mode, syncInsets]);

  /** Scrolls so item `index` sits in the middle of the free area; the stage grows it from there. */
  const scrollItemToCenter = useCallback(
    (index: number) => {
      const el = itemRefs.current[index];
      if (!el) return;
      const header = document.querySelector<HTMLElement>("[data-app-navbar]");
      const top = (header?.getBoundingClientRect().bottom ?? 72) + 12;
      const controlsTop = controlsRef.current?.getBoundingClientRect().top ?? window.innerHeight - 140;
      const center = top + (controlsTop - 14 - top) / 2;
      const rect = el.getBoundingClientRect();
      const lenis = getLenis();
      const limit = lenis ? lenis.limit : document.documentElement.scrollHeight - window.innerHeight;
      const target = Math.min(limit, Math.max(0, window.scrollY + rect.top + rect.height / 2 - center));
      if (lenis) {
        lenis.scrollTo(target, {
          force: true,
          immediate: reducedMotion,
          duration: FOCUS_SCROLL_DURATION_S,
          easing: (t: number) => 1 - Math.pow(1 - t, 4),
        });
      } else {
        window.scrollTo({ top: target, behavior: reducedMotion ? "auto" : "smooth" });
      }
    },
    [reducedMotion],
  );

  const enterFocus = useCallback(
    (index: number) => {
      const stage = stageRef.current;
      if (!stage || flightActive) return;
      syncInsets();
      document.documentElement.classList.add(FOCUS_ROOT_CLASS);
      scrollItemToCenter(index);
      stage.setFocus(index);
      if (!focusHistoryRef.current) {
        const state = window.history.state;
        const base = state && typeof state === "object" ? state : {};
        window.history.pushState({ ...base, folioGalleryFocus: true }, "", window.location.href);
        focusHistoryRef.current = true;
      }
    },
    [flightActive, scrollItemToCenter, syncInsets],
  );

  const performExitFocus = useCallback(() => {
    stageRef.current?.setFocus(null);
    document.documentElement.classList.remove(FOCUS_ROOT_CLASS);
    pointersRef.current.clear();
    pinchRef.current = null;
  }, []);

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
      scrollItemToCenter(next);
      stage.setFocus(next);
    },
    [media.length, scrollItemToCenter],
  );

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
      document.documentElement.classList.remove(FOCUS_ROOT_CLASS);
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
      const stage = stageRef.current;
      switch (event.key) {
        case "ArrowUp":
        case "PageUp":
          event.preventDefault();
          stepFocus(-1);
          break;
        case "ArrowDown":
        case "PageDown":
        case " ":
          event.preventDefault();
          stepFocus(1);
          break;
        case "+":
        case "=":
          event.preventDefault();
          stage?.zoomBy(ZOOM_STEP);
          break;
        case "-":
        case "_":
          event.preventDefault();
          stage?.zoomBy(-ZOOM_STEP);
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
  }, [exitFocus, focused, stepFocus]);

  /* Wheel while focused: trackpad pinch zooms, scrolling pans a zoomed item or steps between items. */
  const focusLayerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const layer = focusLayerRef.current;
    if (!focused || !layer) return undefined;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      const dx = event.deltaX * scale;
      const dy = event.deltaY * scale;
      if (event.ctrlKey) {
        stage.zoomBy(-dy * 0.01);
        return;
      }
      if (stage.viewState().zoom > ZOOM_MIN + 0.01) {
        stage.panBy(-dx, -dy);
        return;
      }
      const wheel = wheelRef.current;
      const now = performance.now();
      if (now < wheel.lockedUntil) return;
      wheel.accumulated += dy;
      if (Math.abs(wheel.accumulated) >= WHEEL_STEP_THRESHOLD) {
        stepFocus(wheel.accumulated > 0 ? 1 : -1);
        wheel.accumulated = 0;
        wheel.lockedUntil = now + WHEEL_STEP_COOLDOWN_MS;
      }
    };
    layer.addEventListener("wheel", onWheel, { passive: false });
    return () => layer.removeEventListener("wheel", onWheel);
  }, [focused, stepFocus]);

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
    enterFocus(index);
  };

  const handleItemKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const index = Number(event.currentTarget.dataset.galleryIndex);
    if (!Number.isInteger(index) || mode !== "gl") return;
    event.preventDefault();
    enterFocus(index);
  };

  const handleLayerPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button")) return;
    event.preventDefault();
    const pointers = pointersRef.current;
    pointers.set(event.pointerId, {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      startTime: performance.now(),
      moved: false,
    });
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* The browser may already have cancelled this touch. */
    }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchRef.current = {
        distance: Math.hypot(a.lastX - b.lastX, a.lastY - b.lastY),
        zoom: stageRef.current?.viewState().zoom ?? 1,
      };
    }
  };

  const handleLayerPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current;
    const pointer = pointers.get(event.pointerId);
    const stage = stageRef.current;
    if (!pointer || !stage) return;
    const dx = event.clientX - pointer.lastX;
    const dy = event.clientY - pointer.lastY;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > TAP_MAX_MOVE_PX) {
      pointer.moved = true;
    }

    if (pointers.size >= 2 && pinchRef.current) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.lastX - b.lastX, a.lastY - b.lastY);
      if (pinchRef.current.distance > 1) {
        stage.zoomTo(pinchRef.current.zoom * (distance / pinchRef.current.distance));
      }
      return;
    }

    if (stage.viewState().zoom > ZOOM_MIN + 0.01) {
      stage.panBy(dx, dy);
    }
  };

  const handleLayerPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current;
    const pointer = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }
    }
    const stage = stageRef.current;
    if (!pointer || !stage || pointers.size > 0 || event.type === "pointercancel") return;

    const elapsed = Math.max(1, performance.now() - pointer.startTime);
    const deltaX = event.clientX - pointer.startX;
    const deltaY = event.clientY - pointer.startY;

    if (!pointer.moved && elapsed < TAP_MAX_MS) {
      /* A tap off the focused item goes back to the slider. */
      if (stage.pick(event.clientX, event.clientY) !== stage.focus) exitFocus();
      return;
    }

    if (stage.viewState().zoom > ZOOM_MIN + 0.01) return;
    const vertical = Math.abs(deltaY) > Math.abs(deltaX) * 1.15;
    const fast = Math.abs(deltaY) / elapsed >= SWIPE_VELOCITY_PX_PER_MS;
    if (vertical && (Math.abs(deltaY) >= SWIPE_DISTANCE_PX || fast)) {
      stepFocus(deltaY < 0 ? 1 : -1);
    }
  };

  const handleLayerDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage || stage.pick(event.clientX, event.clientY) !== stage.focus) return;
    stage.zoomTo(stage.viewState().zoom > ZOOM_MIN + 0.01 ? ZOOM_MIN : 2);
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
        data-mode={mode}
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
                  reveal={index === 0 ? "fade" : "view"}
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

      {glMode ? (
        <div
          ref={focusLayerRef}
          className={styles.focusLayer}
          data-active={focused ? "true" : undefined}
          aria-hidden={focused ? undefined : true}
          onPointerDown={focused ? handleLayerPointerDown : undefined}
          onPointerMove={focused ? handleLayerPointerMove : undefined}
          onPointerUp={focused ? handleLayerPointerUp : undefined}
          onPointerCancel={focused ? handleLayerPointerUp : undefined}
          onDoubleClick={focused ? handleLayerDoubleClick : undefined}
        >
          <div ref={controlsRef} className={styles.controls} data-visible={focused ? "true" : undefined}>
            <div className={styles.controlGroup} role="group" aria-label="Media zoom controls">
              <button
                type="button"
                className={styles.controlButton}
                onClick={() => stageRef.current?.zoomBy(-ZOOM_STEP)}
                disabled={!focused || view.zoom <= ZOOM_MIN + 0.001}
                aria-label="Zoom out media"
              >
                <span className={styles.controlGlass} aria-hidden="true" />
                <span className={styles.controlGlyph}>-</span>
              </button>
              <button
                type="button"
                className={styles.controlButton}
                onClick={() => stageRef.current?.resetView()}
                disabled={!focused || (view.zoom <= ZOOM_MIN + 0.001 && !view.hasPan)}
                aria-label="Reset media zoom and position"
              >
                <span className={styles.controlGlass} aria-hidden="true" />
                <span className={styles.controlGlyph}>reset</span>
              </button>
              <button
                type="button"
                className={styles.controlButton}
                onClick={() => stageRef.current?.zoomBy(ZOOM_STEP)}
                disabled={!focused || view.zoom >= ZOOM_MAX - 0.001}
                aria-label="Zoom in media"
              >
                <span className={styles.controlGlass} aria-hidden="true" />
                <span className={styles.controlGlyph}>+</span>
              </button>
            </div>
            <div className={styles.controlGroup} role="group" aria-label="Media navigation controls">
              <button
                type="button"
                className={styles.controlButton}
                onClick={() => stepFocus(-1)}
                disabled={!hasPrevious}
                aria-label="View previous media"
              >
                <span className={styles.controlGlass} aria-hidden="true" />
                <span className={styles.controlGlyph} aria-hidden="true">
                  ↑
                </span>
              </button>
              <button
                type="button"
                className={styles.controlButton}
                onClick={() => stepFocus(1)}
                disabled={!hasNext}
                aria-label="View next media"
              >
                <span className={styles.controlGlass} aria-hidden="true" />
                <span className={styles.controlGlyph} aria-hidden="true">
                  ↓
                </span>
              </button>
              <button
                type="button"
                className={styles.controlButton}
                onClick={exitFocus}
                disabled={!focused}
                aria-label="Back to the gallery"
              >
                <span className={styles.controlGlass} aria-hidden="true" />
                <span className={styles.controlGlyph}>back</span>
              </button>
            </div>
          </div>
          <p className={styles.position} data-visible={focused ? "true" : undefined} aria-hidden="true">
            {String((focusIndex ?? 0) + 1).padStart(2, "0")} / {String(media.length).padStart(2, "0")}
          </p>
          <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {focused ? `Media ${(focusIndex ?? 0) + 1} of ${media.length}` : ""}
          </p>
        </div>
      ) : null}
    </>
  );
}
