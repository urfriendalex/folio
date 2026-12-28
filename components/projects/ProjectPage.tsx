"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent as ReactFocusEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { RevealLines } from "@/components/motion/RevealLines/RevealLines";
import { usePretextLines } from "@/components/motion/shared/usePretextLines";
import { AsciiBorder } from "@/components/ui/AsciiBorder/AsciiBorder";
import { Overlay } from "@/components/ui/Overlay/Overlay";
import { ProjectFullInfoOverlay } from "@/components/projects/ProjectFullInfoOverlay";
import { ProjectGallery } from "@/components/projects/ProjectGallery/ProjectGallery";
import { ProjectLookPicker } from "@/components/projects/ProjectLookPicker";
import type { ProjectEntry, ProjectSiblingLink } from "@/content/projects/types";
import { warmRoutes } from "@/lib/routeWarmup";
import { useClientMounted } from "@/lib/useClientMounted";
import { useNavigationFlightLock } from "@/lib/useNavigationFlightLock";
import styles from "./ProjectPage.module.scss";

/** Keep in sync with `--reveal-step` in `ProjectPage.module.scss`. */
const TOOLBAR_LINE_STEP_MS = 34;
/** Keep in sync with `--toolbar-desc-transform-ms` in `ProjectPage.module.scss`. */
const TOOLBAR_DESC_TRANSFORM_MS = 320;
/** Keep in sync with action stagger buffer used by `toolbarActionUnderlineReadyMs`. */
const TOOLBAR_UNDERLINE_BUFFER_MS = 120;
/** Start copy while the shell is still opening so it lands as the box settles. */
const TOOLBAR_COPY_REVEAL_DELAY_MS = 80;
/** Wait before pending chrome so instant prefetched navigations do not flash. */
const NAV_PENDING_FEEDBACK_MS = 90;
const PROJECT_OVERVIEW_EXIT_MS = 400;

type ProjectNavDirection = "previous" | "next";

function toolbarActionUnderlineReadyMs(tokenIndex: number, stepMs: number): number {
  const revealActionsDelay = TOOLBAR_DESC_TRANSFORM_MS * 0.2 + stepMs * 2;
  return (
    revealActionsDelay
    + tokenIndex * stepMs
    + TOOLBAR_DESC_TRANSFORM_MS
    + TOOLBAR_UNDERLINE_BUFFER_MS
  );
}
function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function reducedMotionSnapshot() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function reducedMotionServerSnapshot() {
  return false;
}

type ProjectPageProps = {
  nextProject: ProjectSiblingLink;
  previousProject: ProjectSiblingLink;
  project: ProjectEntry;
  /** Preview deployments: offer the looks that are being tried. */
  lookPicker?: boolean;
};

export function ProjectPage({
  nextProject,
  previousProject,
  project,
  lookPicker = false,
}: ProjectPageProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { guardedPush, isPendingNav } = useNavigationFlightLock(pathname);

  /* Where a visitor goes from here: either neighbour, or back to Work. Asked for before this page's
     clips start (they wait for it), so none of the three ever queues behind a video download. Coming
     from the Work index they are already warm and nothing is requested. */
  useEffect(
    () =>
      warmRoutes(router, [
        `/projects/${previousProject.slug}`,
        `/projects/${nextProject.slug}`,
        "/projects",
      ]),
    [nextProject.slug, previousProject.slug, router],
  );

  const [overviewActive, setOverviewActive] = useState(false);
  const [overviewVisible, setOverviewVisible] = useState(false);
  const [overviewContentVisible, setOverviewContentVisible] = useState(false);
  const overviewActiveRef = useRef(false);
  const overviewHistoryRef = useRef(false);
  const overviewTriggerRef = useRef<HTMLElement | null>(null);
  const overviewCloseTimerRef = useRef<number | null>(null);
  const overviewOpenFrameRef = useRef<number | null>(null);
  const overviewContentFrameRef = useRef<number | null>(null);
  const overviewRestoreFrameRef = useRef<number | null>(null);

  const clearOverviewTimers = useCallback(() => {
    if (overviewCloseTimerRef.current !== null) window.clearTimeout(overviewCloseTimerRef.current);
    if (overviewOpenFrameRef.current !== null) window.cancelAnimationFrame(overviewOpenFrameRef.current);
    if (overviewContentFrameRef.current !== null) window.cancelAnimationFrame(overviewContentFrameRef.current);
    if (overviewRestoreFrameRef.current !== null) window.cancelAnimationFrame(overviewRestoreFrameRef.current);
    overviewCloseTimerRef.current = null;
    overviewOpenFrameRef.current = null;
    overviewContentFrameRef.current = null;
    overviewRestoreFrameRef.current = null;
  }, []);

  const performCloseOverview = useCallback(() => {
    if (!overviewActiveRef.current || overviewCloseTimerRef.current !== null) return;
    clearOverviewTimers();
    const html = document.documentElement;
    html.classList.remove("is-overlay-blur-pending");
    html.classList.add("is-overlay-blur-closing");
    setOverviewVisible(false);
    overviewCloseTimerRef.current = window.setTimeout(() => {
      overviewCloseTimerRef.current = null;
      overviewActiveRef.current = false;
      setOverviewActive(false);
      /* Only now: the sheet fades as one. Sending every line away on its own as well cost Safari a frame. */
      setOverviewContentVisible(false);
      html.classList.remove("is-overlay-blur-closing");
      overviewRestoreFrameRef.current = window.requestAnimationFrame(() => {
        overviewRestoreFrameRef.current = null;
        if (overviewTriggerRef.current?.isConnected) {
          overviewTriggerRef.current.focus({ preventScroll: true });
        }
      });
    }, PROJECT_OVERVIEW_EXIT_MS);
  }, [clearOverviewTimers]);

  const closeOverview = useCallback(() => {
    if (overviewHistoryRef.current) {
      overviewHistoryRef.current = false;
      window.history.back();
      return;
    }
    performCloseOverview();
  }, [performCloseOverview]);

  const openOverview = useCallback(() => {
    // Still fading out: a click here used to be dropped, which read as "the reveal didn't fire".
    // Reverse the exit in place instead — content transitions back from wherever it is.
    const closing = overviewActiveRef.current && overviewCloseTimerRef.current !== null;
    if (overviewActiveRef.current && !closing) return;
    clearOverviewTimers();
    if (closing) {
      const html = document.documentElement;
      html.classList.remove("is-overlay-blur-closing");
      html.classList.add("is-overlay-blur-pending");
      if (!overviewHistoryRef.current) {
        const previousState = window.history.state;
        const historyState = previousState && typeof previousState === "object" ? previousState : {};
        window.history.pushState({ ...historyState, folioProjectOverview: true }, "", window.location.href);
        overviewHistoryRef.current = true;
      }
      overviewOpenFrameRef.current = window.requestAnimationFrame(() => {
        overviewOpenFrameRef.current = null;
        setOverviewVisible(true);
        overviewContentFrameRef.current = window.requestAnimationFrame(() => {
          overviewContentFrameRef.current = null;
          setOverviewContentVisible(true);
        });
      });
      return;
    }
    overviewTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    overviewActiveRef.current = true;
    document.documentElement.classList.add("is-overlay-blur-pending");
    document.documentElement.classList.remove("is-overlay-blur-closing");
    setOverviewActive(true);
    setOverviewVisible(false);
    setOverviewContentVisible(false);
    const previousState = window.history.state;
    const historyState = previousState && typeof previousState === "object" ? previousState : {};
    window.history.pushState({ ...historyState, folioProjectOverview: true }, "", window.location.href);
    overviewHistoryRef.current = true;
    overviewOpenFrameRef.current = window.requestAnimationFrame(() => {
      overviewOpenFrameRef.current = null;
      setOverviewVisible(true);
      overviewContentFrameRef.current = window.requestAnimationFrame(() => {
        overviewContentFrameRef.current = null;
        setOverviewContentVisible(true);
      });
    });
  }, [clearOverviewTimers]);

  useEffect(() => {
    const onPopState = () => {
      if (!overviewActiveRef.current) return;
      overviewHistoryRef.current = false;
      performCloseOverview();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [performCloseOverview]);

  useEffect(() => () => {
    clearOverviewTimers();
    if (overviewActiveRef.current) {
      document.documentElement.classList.remove("is-overlay-blur-pending", "is-overlay-blur-closing");
    }
  }, [clearOverviewTimers]);

  const [toolbarPinnedOpen, setToolbarPinnedOpen] = useState(false);
  const [toolbarHovered, setToolbarHovered] = useState(false);
  const [toolbarLinesVisible, setToolbarLinesVisible] = useState(false);
  const [pendingDirection, setPendingDirection] =
    useState<ProjectNavDirection | null>(null);
  const [showNavPending, setShowNavPending] = useState(false);
  const [loadingShown, setLoadingShown] = useState(false);
  const [visitUnderlineReady, setVisitUnderlineReady] = useState(false);
  const [overviewUnderlineReady, setOverviewUnderlineReady] = useState(false);
  const toolbarUnderlineTimersRef = useRef<number[]>([]);
  const hasMounted = useClientMounted();
  const toolbarMeasureRef = useRef<HTMLElement | null>(null);
  const toolbarExpanded = toolbarPinnedOpen || toolbarHovered;
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    reducedMotionSnapshot,
    reducedMotionServerSnapshot,
  );
  const overviewLabel = "show full overview";
  const visitLabel = "visit site";
  const primaryProjectUrl = project.links?.[0]?.url;
  const lineStepMs = reducedMotion ? 8 : TOOLBAR_LINE_STEP_MS;
  const descriptorLines = usePretextLines(
    project.descriptor,
    toolbarMeasureRef,
    "pre-wrap",
    hasMounted,
  );

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setToolbarLinesVisible(toolbarExpanded);
    }, toolbarExpanded && !reducedMotion ? TOOLBAR_COPY_REVEAL_DELAY_MS : 0);

    return () => window.clearTimeout(timerId);
  }, [reducedMotion, toolbarExpanded]);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setShowNavPending(isPendingNav && pendingDirection !== null);
    }, isPendingNav && pendingDirection !== null ? NAV_PENDING_FEEDBACK_MS : 0);

    return () => window.clearTimeout(timerId);
  }, [isPendingNav, pendingDirection]);

  const goToSibling = (direction: ProjectNavDirection) => {
    const target = direction === "next" ? nextProject : previousProject;
    const started = guardedPush(`/projects/${target.slug}`);

    if (!started) {
      return;
    }

    setPendingDirection(direction);
  };

  const { total, descriptorOffset, visitOffset, overviewOffset } =
    useMemo(() => {
      const hasVisit = Boolean(primaryProjectUrl);
      const descriptorLineCount = Math.max(1, descriptorLines.length);
      const overviewOffsetValue = descriptorLineCount;
      const visitOffsetValue = descriptorLineCount + 1;
      return {
        total: descriptorLineCount + (hasVisit ? 2 : 1),
        descriptorOffset: 0,
        visitOffset: visitOffsetValue,
        overviewOffset: overviewOffsetValue,
      };
    }, [descriptorLines.length, primaryProjectUrl]);

  useEffect(() => {
    toolbarUnderlineTimersRef.current.forEach((timerId) => {
      window.clearTimeout(timerId);
    });
    toolbarUnderlineTimersRef.current = [];
    const resetTimer = window.setTimeout(() => {
      setVisitUnderlineReady(false);
      setOverviewUnderlineReady(false);
    }, 0);
    toolbarUnderlineTimersRef.current.push(resetTimer);

    if (!toolbarLinesVisible) {
      return;
    }

    if (reducedMotion) {
      const readyTimer = window.setTimeout(() => {
        setVisitUnderlineReady(true);
        setOverviewUnderlineReady(true);
      }, 0);
      toolbarUnderlineTimersRef.current.push(readyTimer);
      return;
    }

    const scheduleUnderlineReady = (
      tokenIndex: number,
      markReady: (ready: boolean) => void,
    ) => {
      const timerId = window.setTimeout(() => {
        markReady(true);
      }, toolbarActionUnderlineReadyMs(tokenIndex, lineStepMs));
      toolbarUnderlineTimersRef.current.push(timerId);
    };

    if (primaryProjectUrl) {
      scheduleUnderlineReady(visitOffset, setVisitUnderlineReady);
    }

    scheduleUnderlineReady(overviewOffset, setOverviewUnderlineReady);

    return () => {
      toolbarUnderlineTimersRef.current.forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      toolbarUnderlineTimersRef.current = [];
    };
  }, [
    lineStepMs,
    overviewOffset,
    primaryProjectUrl,
    reducedMotion,
    toolbarLinesVisible,
    visitOffset,
  ]);

  const handleToolbarPointerEnter = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (event.pointerType === "mouse") {
      setToolbarHovered(true);
    }
  };

  const handleToolbarPointerLeave = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (event.pointerType === "mouse") {
      setToolbarHovered(false);
    }
  };

  const handleToolbarFocus = (event: ReactFocusEvent<HTMLDivElement>) => {
    // Touch focuses the toggle before click. Let the click handle expansion once.
    if (!event.target.matches(":focus-visible")) return;
    setToolbarHovered(true);
  };

  const handleToolbarBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;

    if (
      !(nextTarget instanceof Node) ||
      !event.currentTarget.contains(nextTarget)
    ) {
      setToolbarHovered(false);
    }
  };

  const handleToggleClick = () => {
    if (toolbarExpanded) {
      setToolbarPinnedOpen(false);
      setToolbarHovered(false);
    } else {
      setToolbarPinnedOpen(true);
    }
  };

  const pendingProjectTitle =
    pendingDirection === "next"
      ? nextProject.title
      : pendingDirection === "previous"
        ? previousProject.title
        : null;

  const isPending = (direction: ProjectNavDirection) =>
    loadingShown || (showNavPending && pendingDirection === direction);

  return (
    <article
      className={`page-shell ${styles.page}`}
      aria-busy={isPendingNav || undefined}
      data-nav-pending={showNavPending ? "true" : undefined}
    >
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {showNavPending && pendingProjectTitle
          ? `Loading ${pendingProjectTitle}`
          : ""}
      </p>
      <Overlay
        keepMounted
        active={overviewActive}
        onClose={closeOverview}
        title={project.title}
        variant="immersive"
        showTitle={false}
        inlineMobileHeader
        visible={overviewVisible}
        contentVisible={overviewContentVisible}
      >
        <ProjectFullInfoOverlay project={project} contentVisible={overviewContentVisible} />
      </Overlay>
      <ProjectGallery project={project} />
      {lookPicker && hasMounted ? <ProjectLookPicker loading={loadingShown} onLoadingChange={setLoadingShown} /> : null}

      <div
        className={styles.toolbarShell}
        data-overlay-toolbar-slide="true"
        data-expanded={toolbarExpanded}
      >
        <div className={styles.toolbarTrack}>
          <a
            href={`/projects/${previousProject.slug}`}
            aria-label={`Previous project: ${previousProject.title}`}
            data-pending={isPending("previous") ? "true" : undefined}
            className={`${styles.navButton} ${styles.previousButton}`}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
                return;
              }
              event.preventDefault();
              goToSibling("previous");
            }}
          >
            <span className={styles.navGlass} aria-hidden="true" />
            {isPending("previous") ? <AsciiBorder /> : null}
            <span className={styles.navWord}>Previous</span>
            <span className={styles.navArrow} aria-hidden="true">←</span>
          </a>

          <div
            className={styles.toolbarCore}
            data-expanded={toolbarExpanded}
            onPointerEnter={handleToolbarPointerEnter}
            onPointerLeave={handleToolbarPointerLeave}
            onFocusCapture={handleToolbarFocus}
            onBlurCapture={handleToolbarBlur}
          >
            <section
              ref={toolbarMeasureRef}
              className={styles.toolbarPanel}
              aria-label={`${project.title} project toolbar`}
            >
              <div className={styles.toolbarHeader}>
                <div className={styles.toolbarCopy}>
                  <h1>{project.title}</h1>
                </div>

                <button
                  type="button"
                  className={styles.expandToggle}
                  aria-expanded={toolbarExpanded}
                  aria-label={
                    toolbarExpanded
                      ? "Collapse project toolbar"
                      : "Expand project toolbar"
                  }
                  onClick={handleToggleClick}
                >
                  <span className={styles.expandGlyph} aria-hidden="true" />
                </button>
              </div>

              <div
                className={styles.toolbarBodyWrap}
                aria-hidden={
                  toolbarExpanded && !toolbarLinesVisible ? true : undefined
                }
              >
                <div className={styles.toolbarBody}>
                  <RevealLines
                    as="p"
                    className={styles.toolbarDescription}
                    lines={descriptorLines}
                    measureLines={false}
                    text={project.descriptor}
                    offset={descriptorOffset}
                    stepMs={lineStepMs}
                    total={total}
                    visible={toolbarLinesVisible}
                  />
                  <div
                    className={styles.toolbarActions}
                    data-has-visit={primaryProjectUrl ? "true" : undefined}
                  >
                    <button
                      type="button"
                      className={`link-underline ${styles.toolbarAction}`}
                      data-align={primaryProjectUrl ? "start" : "end"}
                      data-underline-ready={overviewUnderlineReady ? "true" : undefined}
                      onClick={openOverview}
                      aria-haspopup="dialog"
                      aria-expanded={overviewActive}
                      tabIndex={toolbarLinesVisible ? 0 : -1}
                    >
                      <RevealLines
                        as="span"
                        className={styles.toolbarActionReveal}
                        text={overviewLabel}
                        measureLines={false}
                        offset={overviewOffset}
                        stepMs={lineStepMs}
                        total={total}
                        visible={toolbarLinesVisible}
                      />
                    </button>
                    {primaryProjectUrl ? (
                      <a
                        href={primaryProjectUrl}
                        className={`link-underline ${styles.toolbarAction}`}
                        data-align="end"
                        data-underline-ready={visitUnderlineReady ? "true" : undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={toolbarLinesVisible ? 0 : -1}
                      >
                        <RevealLines
                          as="span"
                          className={styles.toolbarActionReveal}
                          text={visitLabel}
                          measureLines={false}
                          offset={visitOffset}
                          stepMs={lineStepMs}
                          total={total}
                          visible={toolbarLinesVisible}
                        />
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>
          </div>

          <a
            href={`/projects/${nextProject.slug}`}
            aria-label={`Next project: ${nextProject.title}`}
            data-pending={isPending("next") ? "true" : undefined}
            className={`${styles.navButton} ${styles.nextButton}`}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
                return;
              }
              event.preventDefault();
              goToSibling("next");
            }}
          >
            <span className={styles.navGlass} aria-hidden="true" />
            {isPending("next") ? <AsciiBorder /> : null}
            <span className={styles.navWord}>Next</span>
            <span className={styles.navArrow} aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </article>
  );
}
