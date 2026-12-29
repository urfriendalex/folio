"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { ProjectMedia, releaseDetachedVideo } from "@/components/media/ProjectMedia/ProjectMedia";
import { IntentPrefetchLink } from "@/components/navigation/IntentPrefetchLink";
import { ProjectCard } from "@/components/ui/ProjectCard/ProjectCard";
import {
  filterProjectsByType,
  parseProjectFilter,
  PROJECT_FILTERS,
  projectFilterCounts,
  projectFilterLabel,
  type ProjectFilterId,
} from "@/content/projects/categories";
import type { ProjectMediaSlot, ProjectSummary } from "@/content/projects/types";
import { gsap, registerGsapScrollTrigger, scheduleScrollTriggerRefresh, ScrollTrigger } from "@/lib/gsapScroll";
import { onBodyScrollLock, isBodyScrollLocked } from "@/lib/scrollLock";
import { coerceProjectIndexView, readProjectLayout, writeProjectLayout } from "@/lib/projectLayout";
import { useClientMounted } from "@/lib/useClientMounted";
import { usePreloaderComplete } from "@/lib/preloaderComplete";
import { PROJECT_INDEX_PREVIEW_IMAGE_SIZES, thumbnailToMediaSlot } from "@/lib/projectMedia";
import { resolveEase } from "@/lib/motion";
import {
  subscribeVideoHold,
  videoHoldServerSnapshot,
  videoHoldSnapshot,
  warmRoutes,
} from "@/lib/routeWarmup";
import { getLenis, scrollToTop } from "@/lib/smoothScroll";
import { isReturningToWork } from "@/lib/workReturn";
import styles from "./ProjectsIndex.module.scss";

type GridView = "stack" | "wide" | "regular";
type IndexView = "list" | GridView;

type ViewOption = {
  view: IndexView;
  label: string;
  columns: number;
  rows: number;
  variant: "bars" | "grid";
  widthRatio: number;
  heightRatio: number;
  gapRatio: number;
};

const LIST_OPTION: ViewOption = {
  view: "list",
  label: "List view",
  columns: 1,
  rows: 3,
  variant: "grid",
  widthRatio: 0.42,
  heightRatio: 0.48,
  gapRatio: 0.14,
};

const desktopGridOptions: ViewOption[] = [
  {
    view: "stack",
    label: "One column grid",
    columns: 1,
    rows: 2,
    variant: "grid",
    widthRatio: 0.5,
    heightRatio: 0.48,
    gapRatio: 0.09,
  },
  {
    view: "wide",
    label: "Two column grid",
    columns: 2,
    rows: 2,
    variant: "grid",
    widthRatio: 0.5,
    heightRatio: 0.48,
    gapRatio: 0.092,
  },
  {
    view: "regular",
    label: "Three column grid",
    columns: 3,
    rows: 2,
    variant: "grid",
    widthRatio: 0.5,
    heightRatio: 0.48,
    gapRatio: 0.095,
  },
];

const MOBILE_MQ = "(max-width: 48rem)";
/* Above 13–14" laptop CSS widths (~1440–1512). 16" / external / XL only. */
const SUPER_WIDE_QUERY = "(min-width: 100rem)";

function isGridView(view: IndexView): view is GridView {
  return view !== "list";
}

const PREVIEW_CURSOR_OFFSET = 36;
const PREVIEW_VIEWPORT_PAD = 12;
const PREVIEW_LERP = 0.2;
const PREVIEW_CROSSFADE_MS = 280;
/* The preview's poster cuts in at once; its clip is asked for only when the pointer (or the paged
   list on a phone) rests on a project this long. Sweeping the list no longer starts a download per row. */
const PREVIEW_VIDEO_DWELL_MS = 120;
const VIEW_LEAVE_MS = 140;
const VIEW_ENTER_STAGGER_CAP = 8;
/* Filter switch: on the list, leavers slide up as the rows beneath close the gap (the reverse of
   newcomers sliding down). Elsewhere they fade, then stayers glide while newcomers cascade in.
   The cascade spreads over a fixed window, so two cards land one after the other rather than as one. */
const FILTER_EXIT_S = 0.16;
const FILTER_MOVE_S = 0.48;
const FILTER_ENTER_S = 0.32;
const FILTER_ENTER_WINDOW_S = 0.42;
const FILTER_ENTER_STAGGER_MAX_S = 0.12;
/** Keep in sync with the `.filterPanel[data-closing]` transition in the SCSS. */
const FILTER_PANEL_EXIT_MS = 140;
/* List ↔ grid runs in three beats so old and new never share the screen: everything but the names
   clears out, the names travel, then the next view's details arrive around them. */
const VIEW_HANDOFF_CLEAR_S = 0.18;
/** Names set off while the clear is finishing, so the hand-off reads as one motion. */
const VIEW_HANDOFF_TRAVEL_AT_S = 0.1;
const VIEW_HANDOFF_LAND_S = VIEW_HANDOFF_TRAVEL_AT_S + FILTER_MOVE_S;
/* Into the list the beats stay apart: shared names travel alone, the other names follow once they
   land, and only then does the list's own intro (rules, descriptors, years) run down the rows. */
const VIEW_LIST_NAMES_WINDOW_S = 0.3;
const VIEW_LIST_NAMES_STAGGER_MAX_S = 0.05;
/** The intro wave starts while the last names are still settling, so it reads as one continuation. */
const VIEW_LIST_WAVE_OVERLAP_S = 0.22;
/** Descriptor / year settle once a row is in place. Same ease family as a filter arrival. */
const VIEW_TEXT_REPLAY_S = 0.32;
const VIEW_TEXT_REPLAY_Y = 4;

function rectOnScreen(rect: DOMRect) {
  return rect.bottom > 12 && rect.top < window.innerHeight - 12;
}

function morphTitleOf(node: HTMLElement) {
  return node.querySelector<HTMLElement>("[data-view-morph-title]");
}

function morphRestOf(node: HTMLElement) {
  return Array.from(node.querySelectorAll<HTMLElement>("[data-work-morph-rest]"));
}

/* A cloned <video> comes back empty and would start loading on its own, so the clone gets a blank
   canvas in its place; `settleGhostMedia` fills it once the swap has happened. */
function blankGhostVideos(ghost: HTMLElement) {
  ghost.querySelectorAll("video").forEach((copy) => {
    const canvas = document.createElement("canvas");
    canvas.className = copy.className;
    canvas.style.cssText = copy.style.cssText;
    canvas.setAttribute("aria-hidden", "true");
    canvas.width = 0;
    canvas.height = 0;
    copy.replaceWith(canvas);
  });
}

/* Cloned images and videos have to decode again (Safari shows them blank for a beat), so every card
   flashed its placeholder as the switch began. Once React has unmounted the outgoing view, its real,
   already painted media move into the clone instead. A source still on the page keeps its media and
   lends the clone a canvas of each video's current frame. */
function settleGhostMedia(source: HTMLElement, ghost: HTMLElement) {
  if (!source.isConnected) {
    const live = source.querySelectorAll("[data-project-media]");
    ghost.querySelectorAll("[data-project-media]").forEach((copy, index) => {
      const media = live[index];
      if (media) {
        copy.replaceWith(media);
      }
    });
    return;
  }

  const live = source.querySelectorAll("video");
  ghost.querySelectorAll<HTMLCanvasElement>("canvas:not([data-media-dissolve])").forEach((canvas, index) => {
    const video = live[index];
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth) {
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    try {
      canvas.getContext("2d")?.drawImage(video, 0, 0);
    } catch {
      // A cross-origin frame can't be read back; an empty canvas still beats a reloading video.
    }
  });
}

/** Takes a ghost off the page and stops the clips it adopted from still downloading. */
function removeViewGhost(ghost: HTMLElement) {
  ghost.remove();
  ghost.querySelectorAll("video").forEach(releaseDetachedVideo);
}

/** A frozen copy of the outgoing view, parked on top of the page and under the traveling names. */
function createViewGhost(source: HTMLElement) {
  const rect = source.getBoundingClientRect();
  const ghost = source.cloneNode(true) as HTMLElement;
  blankGhostVideos(ghost);

  ghost.querySelectorAll<HTMLElement>("[id]").forEach((node) => {
    node.removeAttribute("id");
  });
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  ghost.removeAttribute("data-hovering");
  ghost.querySelectorAll<HTMLElement>("[data-active]").forEach((node) => {
    node.removeAttribute("data-active");
  });
  ghost.style.position = "fixed";
  ghost.style.top = `${rect.top}px`;
  ghost.style.left = `${rect.left}px`;
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  ghost.style.margin = "0";
  ghost.style.pointerEvents = "none";
  ghost.style.zIndex = "30";
  ghost.style.overflow = "visible";
  ghost.style.transform = "none";
  ghost.style.opacity = "0";
  // Rows bleed by a custom property set on `.page`; the clone sits outside it and would shift inward.
  ghost.style.setProperty("--bleed", getComputedStyle(source).getPropertyValue("--bleed"));

  return ghost;
}

type ViewFlight = {
  tween: gsap.core.Timeline;
  ghosts: HTMLElement[];
  travelers: HTMLElement[];
  touched: HTMLElement[];
};

/** Keep in sync with `--index-stagger` / `--index-text-lag` / `--index-rule-ms` / `--index-rule-delay` in the SCSS. */
const VIEW_INDEX_STAGGER_MS = 60;
const VIEW_INDEX_TEXT_LAG_MS = 40;
const VIEW_INDEX_RULE_MS = 640;
const VIEW_INDEX_RULE_DELAY_MS = 0;
const VIEW_ENTER_DONE_MS =
  VIEW_ENTER_STAGGER_CAP * VIEW_INDEX_STAGGER_MS + VIEW_INDEX_RULE_DELAY_MS + VIEW_INDEX_RULE_MS + 40;
/** Phone list rule: dashed plot, then the gaps close (`--rule-fill-lag` + `--rule-fill-ms` in the SCSS). */
const VIEW_INDEX_MOBILE_RULE_MS = 960;
const VIEW_ENTER_DONE_MOBILE_LIST_MS = VIEW_ENTER_DONE_MS - VIEW_INDEX_RULE_MS + VIEW_INDEX_MOBILE_RULE_MS;
/** Desktop list "W" entrance. Passed to the SCSS as `--w-ms` / `--w-write-ms` on the table. */
const VIEW_W_SWEEP_MS = 1600; // one tile's trip across the row
const VIEW_W_WRITE_MS = 660; // first tile leaving → last tile leaving; sets how wide the letter gets
/** Past this row width the letter stops growing with the screen, or on an ultrawide it turns into a
    flat zigzag of very long tiles crossing at twice the speed. */
const VIEW_W_FULL_WIDTH_PX = 1700;
const VIEW_W_MIN_SCALE = 0.4;

type WTiming = { scale: number; sweepMs: number; writeMs: number };

const VIEW_W_DEFAULT: WTiming = { scale: 1, sweepMs: VIEW_W_SWEEP_MS, writeMs: VIEW_W_WRITE_MS };

/** `scale` is the letter's share of the row (and of the tile width) against the default. The trip gets
    a little longer on wide rows so the tiles do not have to move much faster, and the launch window
    shrinks with the letter: its width on screen follows writeMs / sweepMs. */
function wTimingForWidth(width: number): WTiming {
  const scale = Math.min(1, Math.max(VIEW_W_MIN_SCALE, VIEW_W_FULL_WIDTH_PX / Math.max(1, width)));
  if (scale === 1) {
    return VIEW_W_DEFAULT;
  }

  const sweepMs = Math.round(VIEW_W_SWEEP_MS * scale ** -0.4);
  const writeMs = Math.round((VIEW_W_WRITE_MS * scale * sweepMs) / VIEW_W_SWEEP_MS);
  return { scale: Math.round(scale * 1000) / 1000, sweepMs, writeMs };
}
const LIST_PAGE_LOCK_S = 0.42;
const PREVIEW_INTRO_TAIL_MS = 220;
const PREVIEW_SWIPE_RATIO = 0.28;
const PREVIEW_SWIPE_VELOCITY = 0.55;
const PREVIEW_SWIPE_LOCK = 10;

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function reducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function reducedMotionServerSnapshot() {
  return false;
}

function subscribeMobile(onChange: () => void) {
  const mq = window.matchMedia(MOBILE_MQ);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function mobileSnapshot() {
  return window.matchMedia(MOBILE_MQ).matches;
}

function previewSlot(project: ProjectSummary, stillOnly: boolean): ProjectMediaSlot {
  const slot = thumbnailToMediaSlot(project.thumbnail);
  if (!stillOnly || slot.kind === "image") {
    return slot;
  }

  return {
    ...slot,
    kind: "image",
    desktop: {
      ...slot.desktop,
      src: slot.desktop.poster ?? slot.desktop.src,
    },
    mobile: slot.mobile
      ? {
          ...slot.mobile,
          src: slot.mobile.poster ?? slot.mobile.src,
        }
      : undefined,
  };
}

function headerHeightPx() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--header-height").trim();
  const parsed = Number.parseFloat(raw);

  if (!Number.isFinite(parsed)) {
    return 72;
  }

  if (raw.endsWith("rem")) {
    const fontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return parsed * fontSize;
  }

  return parsed;
}

function writeFilterToUrl(filter: ProjectFilterId) {
  const url = new URL(window.location.href);

  if (filter === "all") {
    url.searchParams.delete("type");
  } else {
    url.searchParams.set("type", filter);
  }

  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState(window.history.state, "", next);
}

type ProjectsIndexProps = {
  projects: ProjectSummary[];
};

export function ProjectsIndex({ projects }: ProjectsIndexProps) {
  const [view, setView] = useState<IndexView>("list");
  const [filter, setFilter] = useState<ProjectFilterId>("all");
  /* List ↔ grid runs out, then in: the shown view fades out on its own, and only then is the next one
     mounted. Mounting it under the fading one froze that layer on top while the list pinned and
     ScrollTrigger refreshed, then cut it away. */
  const [leaving, setLeaving] = useState(false);
  const [pendingView, setPendingView] = useState<IndexView | null>(null);
  const [entered, setEntered] = useState(false);
  /** Back from a project: the light row-by-row entrance instead of the W (desktop) or dashed rules (phone). */
  const [returning] = useState(isReturningToWork);
  const [wTiming, setWTiming] = useState<WTiming>(VIEW_W_DEFAULT);
  /** How many rows the W is drawn over: the ones on screen when the list is longer than that. */
  const [wRows, setWRows] = useState(Number.POSITIVE_INFINITY);
  const [layoutEpoch, setLayoutEpoch] = useState(0);
  const pendingViewRef = useRef<IndexView | null>(null);
  const swapScrollRef = useRef(false);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  /** Outlives `filterMenuOpen` by the exit transition so the panel can fold away. */
  const [filterPanelShown, setFilterPanelShown] = useState(false);
  if (filterMenuOpen && !filterPanelShown) {
    setFilterPanelShown(true);
  }
  const [filterMotion, setFilterMotion] = useState(false);
  /** List ↔ grid: CSS entrance stays off while the handoff moves names and brings the rest in. */
  const [viewMorph, setViewMorph] = useState(false);
  const viewFlightRef = useRef<ViewFlight | null>(null);
  /** Viewport rects of items that survive a filter switch, keyed by slug, read once by the filter motion. */
  const filterFromRectsRef = useRef(new Map<string, DOMRect>());
  const filterExitRef = useRef<{ tween: gsap.core.Animation; nodes: HTMLElement[] } | null>(null);
  const [toolbarFaded, setToolbarFaded] = useState(false);
  const [previewDismissed, setPreviewDismissed] = useState(false);
  const [previewIntroDone, setPreviewIntroDone] = useState(false);
  const [activeHighlightPending, setActiveHighlightPending] = useState(true);
  const [listPinActive, setListPinActive] = useState(true);
  const [filterPanelBox, setFilterPanelBox] = useState({ top: 0, left: 0 });
  const headerRef = useRef<HTMLElement | null>(null);
  const indexBodyRef = useRef<HTMLDivElement | null>(null);
  const filterFieldRef = useRef<HTMLDivElement | null>(null);
  const filterPanelRef = useRef<HTMLDivElement | null>(null);
  const pinRef = useRef<HTMLDivElement | null>(null);
  const pinFrozenRef = useRef(false);
  const visibleProjects = useMemo(() => filterProjectsByType(projects, filter), [filter, projects]);
  const visibleSlugs = visibleProjects.map((project) => project.slug).join(" ");
  const filterCounts = projectFilterCounts(projects);
  const visibleFilters = PROJECT_FILTERS.filter((option) => option.id === "all" || filterCounts[option.id] > 0);
  const [activeSlug, setActiveSlug] = useState(visibleProjects[0]?.slug ?? projects[0]?.slug ?? "");
  const [desktopHovering, setDesktopHovering] = useState(false);
  const rowRefs = useRef(new Map<string, HTMLElement>());
  const gridItemRefs = useRef(new Map<string, HTMLElement>());
  const previousGridRectsRef = useRef(new Map<string, DOMRect>());
  const tableRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const followPreviewRef = useRef<HTMLDivElement | null>(null);
  const dockedPreviewRef = useRef<HTMLAnchorElement | null>(null);
  const previewDismissedRef = useRef(false);
  const previewIntroPlayedRef = useRef(false);
  const previewDismissingRef = useRef(false);
  const releaseRowTopRef = useRef<number | null>(null);
  const filterMenuOpenRef = useRef(false);
  const previewSwipeRef = useRef<{
    id: number;
    x: number;
    y: number;
    t: number;
    dragging: boolean;
    suppressClick: boolean;
  } | null>(null);
  const syncListFromPinRef = useRef<(progress?: number) => void>(() => {});
  const posRef = useRef({ x: 0, y: 0 });
  const targetRef = useRef({ x: 0, y: 0 });
  const hasPointerPosRef = useRef(false);
  const rafRef = useRef(0);
  const activeSlugRef = useRef(activeSlug);
  /* Latest values for GSAP, ScrollTrigger and touch callbacks. A layout effect, declared ahead of the
     others, so every later effect and effect cleanup in the same commit already reads the new ones. */
  useLayoutEffect(() => {
    activeSlugRef.current = activeSlug;
    previewDismissedRef.current = previewDismissed;
    filterMenuOpenRef.current = filterMenuOpen;
  }, [activeSlug, filterMenuOpen, previewDismissed]);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    reducedMotionSnapshot,
    reducedMotionServerSnapshot,
  );
  const isMobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, reducedMotionServerSnapshot);
  const hasMounted = useClientMounted();
  const preloaderComplete = usePreloaderComplete();
  const router = useRouter();
  const routeWarmupHold = useSyncExternalStore(subscribeVideoHold, videoHoldSnapshot, videoHoldServerSnapshot);
  /* The CSS entrance waits for hydration and the preloader: on a hard load it used to run under the
     preloader and, on mobile, restart when the layout settled after hydration (text flashing in,
     snapping away, then replaying). Client navigations are ready on the first render. */
  const enterReady = hasMounted && preloaderComplete;

  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("is-work-index-route");

    return () => {
      html.classList.remove("is-work-index-route");
    };
  }, []);

  /* Every project's route data, asked for before any clip: a dozen small requests (together about
     what one thumbnail clip weighs), after which opening a project needs no network at all. Clips wait
     for it (`routeWarmup`), because a route request sent while one downloads queues behind it. This
     page is in the set too: a hard-loaded page is not in the router's cache, and the way back from a
     project should be as instant as the way in. */
  useEffect(
    () => warmRoutes(router, [...projects.map((project) => `/projects/${project.slug}`), "/projects"]),
    [projects, router],
  );

  useEffect(() => {
    if (!hasMounted || reducedMotion || routeWarmupHold || videoHoldSnapshot()) {
      return;
    }

    const videos = visibleProjects
      .slice(0, 2)
      .map((project) => project.thumbnail.desktop.video)
      .filter((src): src is string => Boolean(src))
      .map((src) => {
        const video = document.createElement("video");
        video.muted = true;
        video.defaultMuted = true;
        video.playsInline = true;
        video.preload = "auto";
        video.src = src;
        video.load();
        return video;
      });

    return () => {
      videos.forEach((video) => {
        video.removeAttribute("src");
        video.load();
      });
    };
  }, [hasMounted, reducedMotion, routeWarmupHold, visibleProjects, visibleSlugs]);

  const viewOptions: ViewOption[] = [...desktopGridOptions, LIST_OPTION];
  const isList = view === "list";
  const pinList = isMobile && isList && !previewDismissed;
  /* A view starts fresh: the list brings its docked preview back, a grid has no row to hover. Set while
     rendering, so the new view never commits with what the last one left behind. */
  const [settledView, setSettledView] = useState(view);
  if (settledView !== view) {
    setSettledView(view);
    if (isList) {
      setPreviewIntroDone(false);
      setActiveHighlightPending(true);
      setPreviewDismissed(false);
    } else {
      setDesktopHovering(false);
    }
  }
  /* While the W is crossing the desktop list the rows are still covered: hold the hover highlight and
     the follow preview back. The pointer is tracked meanwhile, so both pick up where the cursor is the
     moment the entrance ends. */
  const listEntrancePlaying = isList && !isMobile && !reducedMotion && !returning && !entered;
  const listHovering = desktopHovering && !listEntrancePlaying;
  const showFollowPreview = isList && !isMobile && listHovering;
  const showDockedPreview = isList && isMobile;
  const activeProject =
    visibleProjects.find((project) => project.slug === activeSlug) ?? visibleProjects[0];
  const activeMedia = activeProject ? previewSlot(activeProject, reducedMotion) : null;
  const [previewPrevious, setPreviewPrevious] = useState<ProjectSummary | null>(null);
  const previewSlugRef = useRef(activeProject?.slug ?? "");
  const previousMedia = previewPrevious ? previewSlot(previewPrevious, reducedMotion) : null;

  useLayoutEffect(() => {
    const slug = activeProject?.slug ?? "";
    if (!slug || slug === previewSlugRef.current) {
      return;
    }

    const previous =
      visibleProjects.find((project) => project.slug === previewSlugRef.current) ?? null;
    previewSlugRef.current = slug;
    setPreviewPrevious(previous);
    const timeout = window.setTimeout(() => {
      setPreviewPrevious(null);
    }, PREVIEW_CROSSFADE_MS);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [activeProject?.slug, visibleProjects]);

  const setRowNode = (slug: string, node: HTMLElement | null) => {
    if (node) {
      rowRefs.current.set(slug, node);
      return;
    }

    rowRefs.current.delete(slug);
  };

  const setGridItemNode = (slug: string, node: HTMLElement | null) => {
    if (node) {
      gridItemRefs.current.set(slug, node);
      return;
    }

    gridItemRefs.current.delete(slug);
  };

  const captureGridRects = () => {
    const rects = new Map<string, DOMRect>();

    visibleProjects.forEach((project) => {
      const node = gridItemRefs.current.get(project.slug);
      if (node) {
        rects.set(project.slug, node.getBoundingClientRect());
      }
    });

    return rects;
  };

  useLayoutEffect(() => {
    const previousRects = previousGridRectsRef.current;

    if (!previousRects.size || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      previousRects.clear();
      return;
    }

    visibleProjects.forEach((project) => {
      const node = gridItemRefs.current.get(project.slug);
      const previousRect = previousRects.get(project.slug);

      if (!node || !previousRect) {
        return;
      }

      const nextRect = node.getBoundingClientRect();
      const deltaX = previousRect.left - nextRect.left;
      const deltaY = previousRect.top - nextRect.top;
      const scaleX = previousRect.width / nextRect.width;
      const scaleY = previousRect.height / nextRect.height;

      if (Math.abs(deltaX) < 1 && Math.abs(deltaY) < 1 && Math.abs(scaleX - 1) < 0.01) {
        return;
      }

      node.animate(
        [
          {
            transformOrigin: "top left",
            transform: `translate(${deltaX}px, ${deltaY}px) scale(${scaleX}, ${scaleY})`,
          },
          {
            transformOrigin: "top left",
            transform: "translate(0, 0) scale(1, 1)",
          },
        ],
        {
          duration: 420,
          easing: resolveEase("move"),
        },
      );
    });

    previousRects.clear();
  }, [view, visibleProjects, visibleSlugs]);

  /* The page is prerendered (static, CDN-cached, prefetchable), so a shared or reloaded `?type=` filter
     is picked up here, before the first hydrated paint; the list's entrance is still held then. */
  useLayoutEffect(() => {
    const fromUrl = parseProjectFilter(new URLSearchParams(window.location.search).get("type"));
    if (fromUrl === "all") {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL is client-only; must land before the first hydrated paint
    setFilter(fromUrl);
    setActiveSlug(filterProjectsByType(projects, fromUrl)[0]?.slug ?? "");
  }, [projects]);

  /* Layout effect, like the filter above: the saved view has to be in place before the first hydrated
     paint, or the list entrance starts and is then swapped for the grid. */
  useLayoutEffect(() => {
    const mobileQuery = window.matchMedia(MOBILE_MQ);
    const superWideQuery = window.matchMedia(SUPER_WIDE_QUERY);
    let restored = false;

    const syncViewport = () => {
      const mobile = mobileQuery.matches;
      const superWide = superWideQuery.matches;
      const viewport = { mobile, superWide };

      if (!mobile) {
        setFilterMenuOpen(false);
      }
      setView((currentView) => {
        const source = restored ? currentView : readProjectLayout().view;
        restored = true;
        const next = coerceProjectIndexView(source, viewport);
        if (next !== source) {
          writeProjectLayout(next === "list" ? { view: next } : { view: next, grid: next });
        }
        return next;
      });
    };

    syncViewport();

    mobileQuery.addEventListener("change", syncViewport);
    superWideQuery.addEventListener("change", syncViewport);

    return () => {
      mobileQuery.removeEventListener("change", syncViewport);
      superWideQuery.removeEventListener("change", syncViewport);
    };
  }, []);

  useLayoutEffect(() => {
    const node = dockedPreviewRef.current;
    if (node) {
      gsap.killTweensOf(node);
    }

    previewSwipeRef.current = null;
    if (view === "list") {
      previewDismissingRef.current = false;
      previewIntroPlayedRef.current = false;
    }
  }, [view]);

  useEffect(() => {
    if (!isList) {
      hasPointerPosRef.current = false;
    }
  }, [isList]);

  useEffect(() => {
    if (visibleProjects.some((project) => project.slug === activeSlug)) {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect -- Fallback for a row that left mid-event; resets the pointer ref with it
    setActiveSlug(visibleProjects[0]?.slug ?? "");
    setDesktopHovering(false);
    hasPointerPosRef.current = false;
  }, [activeSlug, visibleProjects]);

  const dismissPreview = useCallback(() => {
    const node = dockedPreviewRef.current;
    if (!node || previewDismissedRef.current || previewDismissingRef.current) {
      return;
    }

    previewDismissingRef.current = true;
    const stage = pinRef.current;
    const track = tableRef.current?.querySelector<HTMLElement>('[role="list"]');
    const toolbarHeight = headerRef.current?.getBoundingClientRect().height ?? 48;
    const reserve = Math.max(
      node.getBoundingClientRect().height + 24,
      (stage?.getBoundingClientRect().height ?? 0) - toolbarHeight - (track?.scrollHeight ?? 0),
    );
    stage?.style.setProperty("--preview-reserve", `${reserve}px`);
    gsap.to(node, {
      x: node.getBoundingClientRect().width + 48,
      autoAlpha: 0,
      duration: reducedMotion ? 0.01 : 0.28,
      ease: "power2.in",
      overwrite: "auto",
      onComplete: () => {
        releaseRowTopRef.current =
          rowRefs.current.get(activeSlugRef.current)?.getBoundingClientRect().top ?? null;
        setPreviewDismissed(true);
        gsap.set(node, { x: 0 });
      },
    });
  }, [reducedMotion]);

  useEffect(() => {
    if (!isList || !isMobile || !hasMounted || previewDismissed) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Mirrors ScrollTrigger's pin, which this effect creates and tears down
      setListPinActive(false);
      return;
    }

    registerGsapScrollTrigger();

    const stage = pinRef.current;
    const list = tableRef.current;
    const rowsBySlug = rowRefs.current;
    const rows = visibleProjects
      .map((project) => rowsBySlug.get(project.slug))
      .filter((node): node is HTMLElement => Boolean(node));

    if (!stage || rows.length === 0) {
      return;
    }

    const slugs = visibleProjects.map((project) => project.slug);
    const lastIndex = Math.max(0, slugs.length - 1);
    const clampIndex = gsap.utils.clamp(0, lastIndex);
    const listTrack = () => list?.querySelector<HTMLElement>('[role="list"]') ?? null;
    const paging = { locked: false };
    let currentIndex = clampIndex(Math.max(0, slugs.indexOf(activeSlugRef.current)));

    const applyStageSize = () => {
      if (stage?.style.height) {
        stage.style.height = "";
      }
    };

    const applyIndex = (index: number, animate = true) => {
      if (pinFrozenRef.current || isBodyScrollLocked()) {
        return;
      }

      currentIndex = clampIndex(index);
      const slug = slugs[currentIndex];
      if (slug && activeSlugRef.current !== slug) {
        setActiveSlug(slug);
      }

      const track = listTrack();
      if (!list || !track) {
        return;
      }

      const toolbarH = Math.round(headerRef.current?.getBoundingClientRect().height ?? 48);
      const previewNode = dockedPreviewRef.current;
      const previewReserve = Math.round((previewNode?.getBoundingClientRect().height ?? 148) + 24);
      const available = Math.max(
        96,
        window.innerHeight - headerHeightPx() - toolbarH - previewReserve,
      );
      const overflow = Math.max(0, track.scrollHeight - available);
      if (overflow <= 8) {
        gsap.set(track, { y: 0 });
        return;
      }

      const row = rows[currentIndex] ?? rows[0];
      const y = gsap.utils.clamp(0, overflow, row.offsetTop);
      if (!animate || reducedMotion) {
        gsap.set(track, { y: -y });
        return;
      }

      gsap.to(track, { y: -y, duration: LIST_PAGE_LOCK_S, ease: "power2.inOut", overwrite: "auto" });
    };

    const goBy = (delta: number) => {
      if (paging.locked || pinFrozenRef.current || isBodyScrollLocked() || filterMenuOpenRef.current) {
        return;
      }

      const next = clampIndex(currentIndex + delta);
      if (next === currentIndex) {
        if (delta > 0 && currentIndex === lastIndex) {
          paging.locked = true;
          dismissPreview();
        }
        return;
      }

      paging.locked = true;
      applyIndex(next, true);
      gsap.delayedCall(reducedMotion ? 0.05 : LIST_PAGE_LOCK_S, () => {
        paging.locked = false;
      });
    };

    syncListFromPinRef.current = () => {
      applyIndex(currentIndex, false);
    };

    const ctx = gsap.context(() => {}, pinRef);
    let pinFrame = 0;
    let lenisFrame = 0;

    const createPin = () => {
      applyStageSize();
      applyIndex(currentIndex, false);
      setListPinActive(true);

      ctx.add(() => {
        ScrollTrigger.create({
          id: "work-list-pin",
          trigger: stage,
          start: () => `top ${headerHeightPx()}px`,
          end: "max",
          pin: true,
          pinSpacing: false,
          invalidateOnRefresh: true,
          onRefresh: (self) => {
            if (pinFrozenRef.current || isBodyScrollLocked()) {
              return;
            }

            applyStageSize();
            setListPinActive(self.isActive);
            if (self.isActive) {
              applyIndex(currentIndex, false);
            }
          },
          onToggle: (self) => {
            if (pinFrozenRef.current || isBodyScrollLocked()) {
              return;
            }

            setListPinActive(self.isActive);
            if (self.isActive) {
              applyIndex(currentIndex, false);
            }
          },
        });
      });

      scheduleScrollTriggerRefresh();
      // Queued after the shared refresh, so Lenis picks up the pinned layout in the same frame.
      lenisFrame = window.requestAnimationFrame(() => {
        getLenis()?.resize();
      });
    };

    /* Pinning measures and restyles the stage several times. Run during the route's mount commit,
       every read forces a style pass over the whole freshly mounted page. On a fresh visit (page at
       the top, first project) the CSS `data-list-pin` layout already matches the pinned one, so wait
       until after the first paint; a restored scroll/selection pins immediately to avoid a jump. */
    if (currentIndex === 0 && window.scrollY < 1) {
      pinFrame = window.requestAnimationFrame(() => {
        pinFrame = window.requestAnimationFrame(createPin);
      });
    } else {
      createPin();
    }

    const gesture = { x: 0, y: 0, active: false };
    const isPagingIgnoreTarget = (eventTarget: EventTarget | null) => {
      if (!(eventTarget instanceof Element)) {
        return false;
      }

      return Boolean(
        eventTarget.closest('[data-docked="true"]') ||
          eventTarget.closest("button") ||
          eventTarget.closest('[role="listbox"]') ||
          eventTarget.closest("[data-app-navbar='true']"),
      );
    };

    const onWheel = (event: WheelEvent) => {
      if (isPagingIgnoreTarget(event.target) || pinFrozenRef.current || isBodyScrollLocked()) {
        return;
      }

      event.preventDefault();
      goBy(event.deltaY > 0 ? 1 : -1);
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1 || isPagingIgnoreTarget(event.target)) {
        gesture.active = false;
        return;
      }

      gesture.active = true;
      gesture.x = event.touches[0].clientX;
      gesture.y = event.touches[0].clientY;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!gesture.active || event.touches.length !== 1) {
        return;
      }

      const dy = event.touches[0].clientY - gesture.y;
      const dx = event.touches[0].clientX - gesture.x;
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        event.preventDefault();
      }
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (!gesture.active || event.changedTouches.length === 0) {
        gesture.active = false;
        return;
      }

      const dy = event.changedTouches[0].clientY - gesture.y;
      const dx = event.changedTouches[0].clientX - gesture.x;
      gesture.active = false;

      if (Math.abs(dy) < 36 || Math.abs(dy) < Math.abs(dx)) {
        return;
      }

      goBy(dy < 0 ? 1 : -1);
    };

    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("touchstart", onTouchStart, { passive: true });
    stage.addEventListener("touchmove", onTouchMove, { passive: false });
    stage.addEventListener("touchend", onTouchEnd, { passive: true });

    return () => {
      const shouldRelease = previewDismissedRef.current;
      const slug = activeSlugRef.current;
      const row = rowsBySlug.get(slug);
      const rowTop = releaseRowTopRef.current ?? row?.getBoundingClientRect().top ?? 0;
      releaseRowTopRef.current = null;
      window.cancelAnimationFrame(pinFrame);
      window.cancelAnimationFrame(lenisFrame);
      syncListFromPinRef.current = () => {};
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("touchstart", onTouchStart);
      stage.removeEventListener("touchmove", onTouchMove);
      stage.removeEventListener("touchend", onTouchEnd);
      const track = listTrack();
      if (track) {
        gsap.set(track, { clearProps: "transform" });
      }
      applyStageSize();
      ctx.revert();

      if (!shouldRelease) {
        return;
      }

      window.requestAnimationFrame(() => {
        const node = rowsBySlug.get(slug);
        const top =
          window.scrollY +
          (node?.getBoundingClientRect().top ?? rowTop) -
          rowTop;
        const lenis = getLenis();
        lenis?.resize();
        if (lenis) {
          lenis.scrollTo(Math.max(0, top), { immediate: true, force: true });
        } else {
          window.scrollTo({ top: Math.max(0, top), left: 0, behavior: "auto" });
        }
        ScrollTrigger.refresh();
      });
    };
  }, [dismissPreview, hasMounted, isList, isMobile, previewDismissed, reducedMotion, visibleProjects, visibleSlugs]);

  useEffect(() => {
    if (!isList || !isMobile || !hasMounted) {
      return;
    }

    const paused: ReturnType<typeof ScrollTrigger.getAll> = [];

    return onBodyScrollLock({
      beforeLock() {
        registerGsapScrollTrigger();
        pinFrozenRef.current = true;
        paused.length = 0;
        ScrollTrigger.getAll().forEach((trigger) => {
          trigger.disable(false);
          paused.push(trigger);
        });
      },
      afterUnlock() {
        paused.splice(0).forEach((trigger) => trigger.enable());
        window.requestAnimationFrame(() => {
          pinFrozenRef.current = false;
          syncListFromPinRef.current();
        });
      },
    });
  }, [hasMounted, isList, isMobile]);

  useEffect(() => {
    if (!pinList) {
      return;
    }

    syncListFromPinRef.current();
  }, [pinList, previewDismissed]);

  useEffect(() => {
    if (!isMobile || !hasMounted || isList) {
      return;
    }

    registerGsapScrollTrigger();

    const lastSlug = visibleProjects[visibleProjects.length - 1]?.slug;
    const lastNode = lastSlug
      ? isList
        ? rowRefs.current.get(lastSlug)
        : gridItemRefs.current.get(lastSlug)
      : null;

    if (!lastNode) {
      return;
    }

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        id: "work-toolbar-fade",
        trigger: lastNode,
        start: () => `top ${headerHeightPx() + 8}px`,
        end: "max",
        invalidateOnRefresh: true,
        onToggle: (self) => {
          const shouldFade = self.isActive && self.scroll() > 80;
          setToolbarFaded(shouldFade);
          if (shouldFade) {
            setFilterMenuOpen(false);
          }
        },
      });
    });

    scheduleScrollTriggerRefresh();

    return () => {
      ctx.revert();
      setToolbarFaded(false);
    };
  }, [hasMounted, isList, isMobile, view, visibleProjects, visibleSlugs]);

  useEffect(() => {
    if (!isList || !isMobile) {
      return;
    }

    registerGsapScrollTrigger();
    scheduleScrollTriggerRefresh();
  }, [isList, isMobile]);

  useLayoutEffect(() => {
    if (!hasMounted || !showDockedPreview || previewDismissed) {
      return;
    }

    const node = dockedPreviewRef.current;
    if (!node) {
      return;
    }

    if (previewIntroPlayedRef.current) {
      gsap.set(node, { x: 0, xPercent: 0, autoAlpha: 1 });
    }

    const release = (event: PointerEvent) => {
      const swipe = previewSwipeRef.current;
      if (!swipe || swipe.id !== event.pointerId) {
        return;
      }

      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);

      try {
        if (node.hasPointerCapture(event.pointerId)) {
          node.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Synthetic or already-released pointers can throw.
      }

      node.removeAttribute("data-dragging");

      const dx = event.clientX - swipe.x;
      const dy = event.clientY - swipe.y;
      const dt = Math.max(16, performance.now() - swipe.t);
      const velocity = dx / dt;
      const width = node.getBoundingClientRect().width;
      const horizontal = swipe.dragging || Math.abs(dx) >= Math.abs(dy);
      const shouldDismiss =
        horizontal &&
        (dx > width * PREVIEW_SWIPE_RATIO || velocity > PREVIEW_SWIPE_VELOCITY);

      if (!swipe.dragging && !shouldDismiss) {
        previewSwipeRef.current = null;
        return;
      }

      swipe.suppressClick = true;
      swipe.dragging = false;

      if (shouldDismiss) {
        dismissPreview();
        return;
      }

      gsap.to(node, {
        x: 0,
        duration: reducedMotion ? 0.01 : 0.28,
        ease: "power2.out",
        overwrite: "auto",
      });
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || previewDismissedRef.current || previewDismissingRef.current) {
        return;
      }

      event.stopPropagation();
      gsap.killTweensOf(node);
      gsap.set(node, { xPercent: 0 });
      previewSwipeRef.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        t: performance.now(),
        dragging: false,
        suppressClick: false,
      };
      window.addEventListener("pointermove", onPointerMove, { passive: false });
      window.addEventListener("pointerup", release);
      window.addEventListener("pointercancel", release);
    };

    const onPointerMove = (event: PointerEvent) => {
      const swipe = previewSwipeRef.current;
      if (!swipe || swipe.id !== event.pointerId) {
        return;
      }

      const dx = event.clientX - swipe.x;
      const dy = event.clientY - swipe.y;

      if (!swipe.dragging) {
        if (Math.abs(dx) < PREVIEW_SWIPE_LOCK && Math.abs(dy) < PREVIEW_SWIPE_LOCK) {
          return;
        }

        if (Math.abs(dy) >= Math.abs(dx)) {
          previewSwipeRef.current = null;
          return;
        }

        swipe.dragging = true;
        swipe.t = performance.now();
        try {
          node.setPointerCapture(event.pointerId);
        } catch {
          // Capture is optional; window listeners keep the gesture.
        }
        node.setAttribute("data-dragging", "true");
      }

      event.preventDefault();
      event.stopPropagation();
      gsap.set(node, { x: Math.max(0, dx) });
    };

    const onClickCapture = (event: MouseEvent) => {
      if (!previewSwipeRef.current?.suppressClick) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      previewSwipeRef.current.suppressClick = false;
      previewSwipeRef.current = null;
    };

    node.addEventListener("pointerdown", onPointerDown);
    node.addEventListener("click", onClickCapture, true);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      node.removeEventListener("pointerdown", onPointerDown);
      node.removeEventListener("click", onClickCapture, true);
    };
  }, [dismissPreview, hasMounted, previewDismissed, reducedMotion, showDockedPreview]);

  useEffect(() => {
    if (!hasMounted || !showDockedPreview || previewDismissed || previewIntroDone) {
      return;
    }

    const finish = () => {
      previewIntroPlayedRef.current = true;
      setPreviewIntroDone(true);
      const node = dockedPreviewRef.current;
      if (node) {
        gsap.set(node, { x: 0, xPercent: 0, autoAlpha: 1 });
      }
    };

    if (reducedMotion) {
      finish();
      return;
    }

    const delayMs =
      Math.min(Math.max(visibleProjects.length - 1, 0), VIEW_ENTER_STAGGER_CAP) * VIEW_INDEX_STAGGER_MS +
      PREVIEW_INTRO_TAIL_MS +
      620;
    const timeout = window.setTimeout(finish, delayMs);
    return () => {
      window.clearTimeout(timeout);
    };
  }, [
    hasMounted,
    previewDismissed,
    previewIntroDone,
    reducedMotion,
    showDockedPreview,
    visibleProjects.length,
  ]);

  useEffect(() => {
    if (!previewIntroDone || previewDismissed || !isList || !isMobile) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      setActiveHighlightPending(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isList, isMobile, previewDismissed, previewIntroDone]);

  const applyPreviewTransform = useCallback(() => {
    const node = followPreviewRef.current;
    if (!node) {
      return;
    }

    node.style.transform = `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0)`;
  }, []);

  const tickPreview = useCallback(() => {
    const lerp = reducedMotion ? 1 : PREVIEW_LERP;
    posRef.current.x += (targetRef.current.x - posRef.current.x) * lerp;
    posRef.current.y += (targetRef.current.y - posRef.current.y) * lerp;
    applyPreviewTransform();

    const settled =
      Math.abs(targetRef.current.x - posRef.current.x) < 0.4 &&
      Math.abs(targetRef.current.y - posRef.current.y) < 0.4;

    if (settled) {
      rafRef.current = 0;
      return;
    }

    // eslint-disable-next-line react-hooks/immutability -- Intentional self-scheduling animation loop.
    rafRef.current = window.requestAnimationFrame(tickPreview);
  }, [applyPreviewTransform, reducedMotion]);

  const movePreviewToward = useCallback(
    (clientX: number, clientY: number) => {
      const node = followPreviewRef.current;
      const width = node?.offsetWidth ?? 560;
      const height = node?.offsetHeight ?? 300;
      const maxX = Math.max(PREVIEW_VIEWPORT_PAD, window.innerWidth - width - PREVIEW_VIEWPORT_PAD);
      const maxY = Math.max(headerHeightPx(), window.innerHeight - height - PREVIEW_VIEWPORT_PAD);
      const x = Math.min(Math.max(PREVIEW_VIEWPORT_PAD, clientX + PREVIEW_CURSOR_OFFSET), maxX);
      const y = Math.min(Math.max(headerHeightPx(), clientY + PREVIEW_CURSOR_OFFSET), maxY);

      targetRef.current = { x, y };

      if (!hasPointerPosRef.current || reducedMotion) {
        hasPointerPosRef.current = true;
        posRef.current = { x, y };
        applyPreviewTransform();
        return;
      }

      if (!rafRef.current) {
        rafRef.current = window.requestAnimationFrame(tickPreview);
      }
    },
    [applyPreviewTransform, reducedMotion, tickPreview],
  );

  useLayoutEffect(() => {
    if (!showFollowPreview) {
      return;
    }

    applyPreviewTransform();
  }, [applyPreviewTransform, showFollowPreview]);

  useEffect(() => {
    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const activateRow = (slug: string) => {
    setActiveSlug(slug);
    if (!isMobile) {
      setDesktopHovering(true);
    }
  };

  const handleDockedPreviewClick = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (!previewSwipeRef.current?.suppressClick) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    previewSwipeRef.current.suppressClick = false;
    previewSwipeRef.current = null;
  };

  const handleTablePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isMobile || !isList || event.pointerType !== "mouse") {
      return;
    }

    movePreviewToward(event.clientX, event.clientY);
  };

  const handleTablePointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isMobile || event.pointerType !== "mouse") {
      return;
    }

    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) {
      return;
    }

    setDesktopHovering(false);
    hasPointerPosRef.current = false;
  };

  const handleTableBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    if (isMobile) {
      return;
    }

    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) {
      return;
    }

    setDesktopHovering(false);
  };

  const handleRowFocus = (slug: string) => {
    if (isMobile) {
      return;
    }

    activateRow(slug);

    const node = rowRefs.current.get(slug);
    if (!node) {
      return;
    }

    const rect = node.getBoundingClientRect();
    movePreviewToward(rect.right - 48, rect.top + rect.height / 2);
  };

  const selectedView = pendingView ?? view;

  /** The mobile list pin is torn down before the swap, so its spacer doesn't linger under the next view. */
  const releaseListPin = () => {
    registerGsapScrollTrigger();
    ScrollTrigger.getById("work-list-pin")?.kill();
    setListPinActive(false);
  };

  const clearViewFlight = () => {
    const flight = viewFlightRef.current;
    if (!flight) {
      return;
    }

    flight.tween.kill();
    flight.ghosts.forEach(removeViewGhost);
    flight.travelers.forEach((node) => node.remove());
    gsap.set(flight.touched, { clearProps: "transform,opacity,visibility" });
    viewFlightRef.current = null;
    setViewMorph(false);
  };

  useEffect(() => {
    return () => {
      const flight = viewFlightRef.current;
      if (!flight) {
        return;
      }

      flight.tween.kill();
      flight.ghosts.forEach(removeViewGhost);
      flight.travelers.forEach((node) => node.remove());
      viewFlightRef.current = null;
    };
  }, []);

  /**
   * List ↔ grid, for whatever happens to be on screen.
   * Names that are visible in both views travel. Anything that won't be in the next view fades out.
   * Anything that wasn't on screen slides in the way a filter arrival does. On the list, descriptors
   * and years settle after the rows are in place, and the rules draw then.
   */
  const handoffIndexView = (next: IndexView) => {
    clearViewFlight();

    const fromView = view;
    const outgoing = (fromView === "list" ? tableRef.current : gridRef.current);
    const pane = indexBodyRef.current?.getBoundingClientRect();
    if (!outgoing || !pane) {
      return false;
    }

    const oldTitleRects = new Map<string, DOMRect>();
    /* The traveling copy lives on <body>, outside the row or card it inherits type from, so it carries
       the origin's computed type with it; otherwise it renders wider and wraps differently in flight. */
    const oldTitleType = new Map<string, Partial<CSSStyleDeclaration>>();
    outgoing.querySelectorAll<HTMLElement>("[data-slug]").forEach((node) => {
      if (!rectOnScreen(node.getBoundingClientRect())) {
        return;
      }

      const title = morphTitleOf(node);
      const slug = node.dataset.slug ?? "";
      if (!title || !slug) {
        return;
      }

      const titleRect = title.getBoundingClientRect();
      if (rectOnScreen(titleRect)) {
        oldTitleRects.set(slug, titleRect);
        const style = getComputedStyle(title);
        oldTitleType.set(slug, {
          color: style.color,
          fontFamily: style.fontFamily,
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          fontFeatureSettings: style.fontFeatureSettings,
          letterSpacing: style.letterSpacing,
          lineHeight: style.lineHeight,
          textTransform: style.textTransform,
        });
      }
    });

    const ghostSources: HTMLElement[] = [outgoing];
    const preview = fromView === "list" ? dockedPreviewRef.current ?? followPreviewRef.current : null;
    if (preview && rectOnScreen(preview.getBoundingClientRect())) {
      ghostSources.push(preview);
    }
    const ghosts = ghostSources.map(createViewGhost);

    ghosts.forEach((ghost) => {
      ghost.classList.add(styles.viewGhost);
      document.body.appendChild(ghost);
    });

    flushSync(() => {
      if (fromView === "list") {
        releaseListPin();
      }
      setDesktopHovering(false);
      setFilterMotion(false);
      setViewMorph(true);
      setEntered(true);
      swapScrollRef.current = true;
      setView(next);
    });
    ghostSources.forEach((source, index) => settleGhostMedia(source, ghosts[index]));

    const incoming = (next === "list" ? tableRef.current : gridRef.current);
    if (!incoming) {
      ghosts.forEach(removeViewGhost);
      setViewMorph(false);
      return true;
    }

    const shared: HTMLElement[] = [];
    const entering: HTMLElement[] = [];
    const itemSelector = next === "list" ? "[role='list'] > [data-slug]" : ":scope > [data-slug]";
    incoming.querySelectorAll<HTMLElement>(itemSelector).forEach((node) => {
      if (!rectOnScreen(node.getBoundingClientRect())) {
        return;
      }

      const slug = node.dataset.slug ?? "";
      const title = morphTitleOf(node);
      const from = oldTitleRects.get(slug);
      if (from && title && rectOnScreen(title.getBoundingClientRect())) {
        shared.push(node);
        return;
      }

      entering.push(node);
    });

    // Shared names leave the clone at once: their traveling copies take over in the same spot.
    const sharedSlugs = new Set(shared.map((node) => node.dataset.slug ?? ""));
    ghosts.forEach((ghost) => {
      ghost.querySelectorAll<HTMLElement>("[data-view-morph-title]").forEach((title) => {
        const slug = title.closest<HTMLElement>("[data-slug]")?.dataset.slug ?? "";
        if (sharedSlugs.has(slug)) {
          title.style.opacity = "0";
        }
      });
    });

    const travelers: HTMLElement[] = [];
    const touched: HTMLElement[] = [];
    const timeline = gsap.timeline({
      onComplete: () => {
        travelers.forEach((node) => node.remove());
        ghosts.forEach(removeViewGhost);
        gsap.set(touched, { clearProps: "transform,opacity,visibility" });
        viewFlightRef.current = null;
        setViewMorph(false);
      },
    });
    viewFlightRef.current = { tween: timeline, ghosts, travelers, touched };

    gsap.set(ghosts, { opacity: 1 });
    timeline.to(ghosts, { opacity: 0, duration: VIEW_HANDOFF_CLEAR_S, ease: "power1.in" }, 0);
    timeline.set(ghosts, { display: "none" }, VIEW_HANDOFF_CLEAR_S);

    shared.forEach((node) => {
      const title = morphTitleOf(node);
      const from = oldTitleRects.get(node.dataset.slug ?? "");
      if (!title || !from) {
        return;
      }

      const to = title.getBoundingClientRect();
      const traveler = title.cloneNode(true) as HTMLElement;
      traveler.style.position = "fixed";
      traveler.style.left = "0";
      traveler.style.top = "0";
      traveler.style.margin = "0";
      /* Start at the origin's width so a wrapped card title wraps the same, and widen (or narrow) to the
         destination's in flight: any one-line ↔ two-line reflow happens while the name is moving. */
      traveler.style.width = `${Math.ceil(from.width) + 1}px`;
      traveler.style.maxWidth = "none";
      traveler.style.whiteSpace = "normal";
      traveler.style.display = "inline-block";
      traveler.style.pointerEvents = "none";
      traveler.style.zIndex = "40";
      traveler.style.opacity = "1";
      Object.assign(traveler.style, oldTitleType.get(node.dataset.slug ?? ""));
      document.body.appendChild(traveler);
      travelers.push(traveler);

      gsap.set(title, { opacity: 0 });
      gsap.set(traveler, {
        x: Math.round(from.left),
        y: Math.round(from.top),
      });
      touched.push(title);
      timeline.to(
        traveler,
        {
          x: Math.round(to.left),
          y: Math.round(to.top),
          width: Math.ceil(to.width) + 1,
          duration: FILTER_MOVE_S,
          ease: "power3.inOut",
        },
        VIEW_HANDOFF_TRAVEL_AT_S,
      );
      timeline.set(title, { opacity: 1 }, VIEW_HANDOFF_LAND_S);
      timeline.set(traveler, { opacity: 0 }, VIEW_HANDOFF_LAND_S);
    });

    const replay: HTMLElement[] = [];
    // Entering grid cards arrive whole once the names land; list rows still settle their text per row.
    const holdText = next === "list" ? [...shared, ...entering] : shared;
    holdText.forEach((node) => {
      morphRestOf(node).forEach((rest) => {
        gsap.set(rest, { opacity: 0, y: next === "list" ? VIEW_TEXT_REPLAY_Y : 0 });
        touched.push(rest);
        replay.push(rest);
      });
    });

    const toList = next === "list";
    const enterStart = toList
      ? shared.length
        ? VIEW_HANDOFF_LAND_S
        : VIEW_HANDOFF_CLEAR_S
      : VIEW_HANDOFF_LAND_S - 0.06;
    const stagger =
      entering.length > 1
        ? Math.min(
            toList ? VIEW_LIST_NAMES_STAGGER_MAX_S : FILTER_ENTER_STAGGER_MAX_S,
            (toList ? VIEW_LIST_NAMES_WINDOW_S : FILTER_ENTER_WINDOW_S) / (entering.length - 1),
          )
        : 0;
    if (entering.length) {
      touched.push(...entering);
      timeline.fromTo(
        entering,
        { autoAlpha: 0, y: 10 },
        { autoAlpha: 1, y: 0, duration: FILTER_ENTER_S, ease: "power2.out", stagger },
        enterStart,
      );
    }

    if (!toList) {
      // Card images and captions follow the names in reading order, a beat apart.
      replay.forEach((node) => {
        const item = node.closest<HTMLElement>("[data-slug]");
        const at = VIEW_HANDOFF_LAND_S - 0.06 + Math.max(0, shared.indexOf(item as HTMLElement)) * 0.03;
        timeline.to(node, { opacity: 1, y: 0, duration: 0.36, ease: "power2.out" }, at);
      });
      return true;
    }

    const namesIn = entering.length
      ? enterStart + (entering.length - 1) * stagger + FILTER_ENTER_S - VIEW_LIST_WAVE_OVERLAP_S
      : VIEW_HANDOFF_LAND_S;
    const rows = Array.from(incoming.querySelectorAll<HTMLElement>("[role='list'] > [data-slug]"));
    // Same rhythm as the first load: each row's rule draws, its text lands a beat later.
    const waveAt = (row: HTMLElement | null) =>
      namesIn +
      (Math.min(Math.max(row ? rows.indexOf(row) : 0, 0), VIEW_ENTER_STAGGER_CAP) * VIEW_INDEX_STAGGER_MS) / 1000;

    replay.forEach((node) => {
      const at = waveAt(node.closest<HTMLElement>("[data-slug]")) + VIEW_INDEX_TEXT_LAG_MS / 1000;
      timeline.to(node, { opacity: 1, y: 0, duration: VIEW_TEXT_REPLAY_S, ease: "power2.out" }, at);
    });

    rows.forEach((row) => {
      timeline.call(() => {
        row.dataset.listArrive = "true";
      }, [], waveAt(row));
    });
    timeline.call(() => {
      rows.forEach((row) => {
        delete row.dataset.listArrive;
      });
    }, [], waveAt(rows.at(-1) ?? null) + VIEW_INDEX_RULE_MS / 1000 + 0.04);

    return true;
  };

  const requestIndexView = (next: IndexView) => {
    if (next === selectedView) {
      return;
    }

    writeProjectLayout(isGridView(next) ? { view: next, grid: next } : { view: next });

    if (leaving) {
      // Latest pick wins; the swap at the end of the fade reads it.
      pendingViewRef.current = next;
      setPendingView(next);
      return;
    }

    if (isGridView(view) && isGridView(next)) {
      clearViewFlight();
      previousGridRectsRef.current = captureGridRects();
      startTransition(() => {
        setView(next);
      });
      return;
    }

    if (!reducedMotion && handoffIndexView(next)) {
      return;
    }

    if (reducedMotion) {
      pendingViewRef.current = null;
      setPendingView(null);
      setFilterMotion(false);
      setEntered(true);
      if (isList) {
        releaseListPin();
      }
      swapScrollRef.current = true;
      setView(next);
      return;
    }

    pendingViewRef.current = next;
    setPendingView(next);
    setFilterMotion(false);
    setLeaving(true);
  };

  useLayoutEffect(() => {
    if (!swapScrollRef.current) {
      return;
    }
    swapScrollRef.current = false;

    const lenis = getLenis();
    lenis?.resize();

    const toolbar = headerRef.current;
    const body = indexBodyRef.current;
    if (!toolbar || !body) {
      return;
    }

    /* Open the new view at its first item: put the toolbar's natural spot (just above the content) under
       the site header. Measured from the content, since the toolbar is sticky on desktop and reads as
       already in place while the previous view was scrolled deep. */
    const delta = body.getBoundingClientRect().top - toolbar.getBoundingClientRect().height - headerHeightPx();
    if (Math.abs(delta) < 1) {
      return;
    }

    const nextY = Math.max(0, window.scrollY + delta);
    window.scrollTo({ top: nextY, left: 0, behavior: "auto" });
    lenis?.scrollTo(nextY, { immediate: true, force: true });
  }, [view]);

  useEffect(() => {
    if (!leaving) {
      return;
    }

    const id = window.setTimeout(() => {
      const next = pendingViewRef.current ?? view;
      pendingViewRef.current = null;
      setPendingView(null);
      setLeaving(false);
      // Replays the entrance, also when the pick came back to the view that was leaving.
      setEntered(false);
      setLayoutEpoch((epoch) => epoch + 1);

      if (next !== view) {
        if (view === "list") {
          releaseListPin();
        }
        swapScrollRef.current = true;
        setView(next);
      }
    }, VIEW_LEAVE_MS);

    return () => window.clearTimeout(id);
  }, [leaving, view]);

  useEffect(() => {
    /* The entrance is held until `enterReady` (hydrated, preloader done); count from there, or a
       direct load would mark it finished before it was ever shown. */
    if (leaving || reducedMotion || !enterReady) {
      return;
    }

    const id = window.setTimeout(
      () => {
        setEntered(true);
      },
      view !== "list" || returning
        ? VIEW_ENTER_DONE_MS
        : isMobile
          ? VIEW_ENTER_DONE_MOBILE_LIST_MS
          : wTiming.sweepMs + wTiming.writeMs + 40,
    );

    return () => window.clearTimeout(id);
  }, [enterReady, isMobile, view, layoutEpoch, leaving, reducedMotion, returning, wTiming]);

  /* Size the W for the rows it is about to cross, before the entrance paints: its speed and size from
     the row width, its height from how many rows fit on screen. A letter spread over a list taller
     than the screen would show only its top half. */
  useLayoutEffect(() => {
    if (view !== "list" || isMobile) {
      return;
    }

    /* Measure a row, not the table: rows bleed past it through negative inline margins. */
    const table = tableRef.current;
    const row = table?.querySelector<HTMLElement>('[role="listitem"]');
    const width = row?.offsetWidth;
    const rowHeight = row?.offsetHeight;
    if (!table || !width || !rowHeight) {
      return;
    }

    const top = Math.max(0, table.getBoundingClientRect().top);
    setWRows(Math.max(2, Math.floor((window.innerHeight - top) / rowHeight)));

    const next = wTimingForWidth(width);
    setWTiming((current) =>
      current.scale === next.scale && current.sweepMs === next.sweepMs ? current : next,
    );
  }, [enterReady, isMobile, view, layoutEpoch]);

  const filterItemNodes = () =>
    Array.from(
      (isList ? tableRef.current : gridRef.current)?.querySelectorAll<HTMLElement>("[data-slug]") ?? [],
    );

  const applyFilter = (next: ProjectFilterId) => {
    setFilterMenuOpen(false);

    const pendingExit = filterExitRef.current;
    if (pendingExit) {
      // A newer pick replaces the exit in flight; its rows come back before we measure again.
      pendingExit.tween.kill();
      gsap.set(pendingExit.nodes, { autoAlpha: 1, clearProps: "transform" });
      filterExitRef.current = null;
    }

    if (next === filter) {
      return;
    }

    const nextProjects = filterProjectsByType(projects, next);
    const nextSlugs = new Set(nextProjects.map((project) => project.slug));

    const commit = () => {
      filterExitRef.current = null;
      const fromRects = new Map<string, DOMRect>();
      filterItemNodes().forEach((node) => {
        const slug = node.dataset.slug;
        if (slug && nextSlugs.has(slug)) {
          fromRects.set(slug, node.getBoundingClientRect());
        }
      });
      filterFromRectsRef.current = fromRects;
      setFilterMotion(true);
      setFilter(next);
      writeFilterToUrl(next);
      setActiveSlug(nextProjects[0]?.slug ?? "");
    };

    scrollToTop({ force: true });

    const leaving = reducedMotion
      ? []
      : filterItemNodes().filter((node) => !nextSlugs.has(node.dataset.slug ?? ""));

    if (!leaving.length) {
      commit();
      return;
    }

    if (!isList) {
      filterExitRef.current = {
        nodes: leaving,
        tween: gsap.to(leaving, {
          autoAlpha: 0,
          duration: FILTER_EXIT_S,
          ease: "power2.out",
          overwrite: true,
          onComplete: commit,
        }),
      };
      return;
    }

    /* Slide each leaver up out of its slot while the rows below rise by the same amount, so the
       list closes in one motion instead of fading and then jumping. */
    const leavingSet = new Set(leaving);
    const rows = filterItemNodes();
    const timeline = gsap.timeline({ onComplete: commit });
    let collapsed = 0;

    rows.forEach((node) => {
      const height = node.getBoundingClientRect().height;
      if (leavingSet.has(node)) {
        timeline.to(
          node,
          { y: -(collapsed + height), duration: FILTER_MOVE_S, ease: "power3.inOut", overwrite: "auto" },
          0,
        );
        timeline.to(
          node,
          { autoAlpha: 0, duration: FILTER_MOVE_S * 0.85, ease: "power2.out", overwrite: "auto" },
          0,
        );
        collapsed += height;
        return;
      }
      if (collapsed > 0) {
        timeline.to(
          node,
          { y: -collapsed, duration: FILTER_MOVE_S, ease: "power3.inOut", overwrite: true },
          0,
        );
      }
    });

    filterExitRef.current = { nodes: rows, tween: timeline };
  };

  useLayoutEffect(() => {
    if (!filterMotion) {
      return;
    }

    const items = Array.from(
      (isList ? tableRef.current : gridRef.current)?.querySelectorAll<HTMLElement>("[data-slug]") ?? [],
    );
    const fromRects = filterFromRectsRef.current;
    filterFromRectsRef.current = new Map();

    if (!items.length) {
      setFilterMotion(false);
      setEntered(true);
      return;
    }

    if (reducedMotion) {
      gsap.set(items, { autoAlpha: 1, clearProps: "transform" });
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Depends on the rows just committed to the DOM
      setFilterMotion(false);
      setEntered(true);
      return;
    }

    /* Drop the exit slide before measuring, so the FLIP reads layout position, not the transform
       that just closed the gap. */
    gsap.set(items, { clearProps: "transform" });

    const staying = items.filter((node) => fromRects.has(node.dataset.slug ?? ""));
    const entering = items.filter((node) => !fromRects.has(node.dataset.slug ?? ""));
    const timeline = gsap.timeline({
      onComplete: () => {
        gsap.set(items, { clearProps: "transform" });
        setFilterMotion(false);
        setEntered(true);
      },
    });

    staying.forEach((node) => {
      const from = fromRects.get(node.dataset.slug ?? "");
      const to = node.getBoundingClientRect();
      if (!from) {
        return;
      }
      const x = from.left - to.left;
      const y = from.top - to.top;
      gsap.set(node, { autoAlpha: 1 });
      if (Math.abs(x) >= 1 || Math.abs(y) >= 1) {
        timeline.fromTo(node, { x, y }, { x: 0, y: 0, duration: FILTER_MOVE_S, ease: "power3.inOut" }, 0);
      }
    });

    if (entering.length) {
      const stagger =
        entering.length > 1
          ? Math.min(FILTER_ENTER_STAGGER_MAX_S, FILTER_ENTER_WINDOW_S / (entering.length - 1))
          : 0;
      timeline.fromTo(
        entering,
        { autoAlpha: 0, y: 10 },
        { autoAlpha: 1, y: 0, duration: FILTER_ENTER_S, ease: "power2.out", stagger },
        // Newcomers start once the stayers are underway, so the move reads first.
        staying.length ? FILTER_MOVE_S * 0.35 : 0,
      );
    }

    return () => {
      timeline.kill();
      gsap.set(items, { autoAlpha: 1, clearProps: "transform" });
    };
  }, [filterMotion, isList, reducedMotion, visibleSlugs]);

  useEffect(() => {
    if (!filterMenuOpen) {
      return;
    }

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }

      const field = filterFieldRef.current;
      const panel = filterPanelRef.current;
      if ((field && field.contains(target)) || (panel && panel.contains(target))) {
        return;
      }

      setFilterMenuOpen(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFilterMenuOpen(false);
      }
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [filterMenuOpen]);

  useEffect(() => {
    if (filterMenuOpen || !filterPanelShown) {
      return;
    }

    const timer = window.setTimeout(() => setFilterPanelShown(false), FILTER_PANEL_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [filterMenuOpen, filterPanelShown]);

  const syncFilterPanelBox = () => {
    const trigger = filterFieldRef.current?.querySelector("button");
    if (!trigger) {
      return;
    }

    const rect = trigger.getBoundingClientRect();
    setFilterPanelBox({
      top: Math.round(rect.bottom + 4),
      left: Math.round(Math.max(10, rect.left)),
    });
  };

  useLayoutEffect(() => {
    if (!filterMenuOpen) {
      return;
    }

    syncFilterPanelBox();

    const onMove = () => {
      syncFilterPanelBox();
    };

    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, { passive: true });
    const unsubscribeLenis = getLenis()?.on("scroll", onMove);

    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove);
      unsubscribeLenis?.();
    };
  }, [filterMenuOpen]);

  const filterTriggerLabel = filter === "all" ? "Filter" : projectFilterLabel(filter);

  const previewIntroDelayMs =
    Math.min(Math.max(visibleProjects.length - 1, 0), VIEW_ENTER_STAGGER_CAP) *
      VIEW_INDEX_STAGGER_MS +
    PREVIEW_INTRO_TAIL_MS;

  const toolbar = (
      <header
        ref={headerRef}
        className={styles.header}
        data-filter-open={filterMenuOpen ? "true" : undefined}
        data-faded={toolbarFaded ? "true" : undefined}
      >
        <h1 className="sr-only">Work</h1>
        <div ref={filterFieldRef} className={styles.filterField}>
          <button
            type="button"
            className={styles.filterTrigger}
            aria-haspopup="listbox"
            aria-expanded={filterMenuOpen}
            aria-label={filter === "all" ? "Filter projects" : `Filter: ${filterTriggerLabel}`}
            data-open={filterMenuOpen ? "true" : undefined}
            data-selected={filter !== "all" ? "true" : undefined}
            onClick={() => {
              if (toolbarFaded) {
                return;
              }

              setFilterMenuOpen((open) => {
                if (!open) {
                  syncFilterPanelBox();
                }

                return !open;
              });
            }}
          >
            <span className={styles.filterTriggerLabel}>{filterTriggerLabel}</span>
            <span className={styles.filterPlus} aria-hidden="true">
              <span className={styles.filterPlusBar} />
              <span className={styles.filterPlusBar} />
            </span>
          </button>
        </div>
        <div className={styles.filters} role="radiogroup" aria-label="Project type">
          {visibleFilters.map((option) => {
            const isActive = option.id === filter;

            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                className={styles.filter}
                aria-checked={isActive}
                data-active={isActive}
                onClick={() => applyFilter(option.id)}
              >
                <span className={styles.filterLabel}>{option.label}</span>
              </button>
            );
          })}
        </div>
        <div className={styles.viewSwitch} role="group" aria-label="Project layout">
          {viewOptions.map((option) => {
            const isActive = option.view === selectedView;

            return (
              <button
                key={option.view}
                type="button"
                className={styles.viewButton}
                data-layout={option.view}
                data-active={isActive}
                aria-pressed={isActive}
                aria-label={option.label}
                onClick={() => requestIndexView(option.view)}
              >
                <span className={styles.viewButtonFrame} aria-hidden="true">
                  <span
                    className={styles.viewGlyph}
                    data-variant={option.variant}
                    style={
                      {
                        "--icon-columns": option.columns,
                        "--icon-rows": option.rows,
                        "--icon-width-ratio": option.widthRatio,
                        "--icon-height-ratio": option.heightRatio,
                        "--icon-gap-ratio": option.gapRatio,
                      } as CSSProperties
                    }
                  >
                    {Array.from({ length: option.columns * option.rows }, (_, cellIndex) => (
                      <span key={`${option.view}-${cellIndex}`} className={styles.viewGlyphCell} />
                    ))}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </header>
  );

  return (
    <section
      className={`page-shell ${styles.page}`}
      data-work-index="true"
      data-crossfade={layoutEpoch > 0 ? "true" : undefined}
      data-entered={entered ? "true" : undefined}
      data-enter-ready={enterReady ? "true" : undefined}
      data-returning={returning ? "true" : undefined}
      data-filter-motion={filterMotion ? "true" : undefined}
      data-view-morph={viewMorph ? "true" : undefined}
      data-list-layout={isList ? "true" : undefined}
      data-active-highlight-pending={activeHighlightPending && isList ? "true" : undefined}
      style={{ "--preview-intro-delay": `${previewIntroDelayMs / 1000}s` } as CSSProperties}
    >
      <div
        ref={pinRef}
        className={styles.pinStage}
        data-list-pin={pinList && listPinActive ? "true" : undefined}
        data-lenis-prevent={pinList && listPinActive ? "" : undefined}
      >
      {toolbar}
      {filterPanelShown && hasMounted
        ? createPortal(
            <div
              ref={filterPanelRef}
              className={styles.filterPanel}
              data-closing={filterMenuOpen ? undefined : "true"}
              role="listbox"
              aria-label="Project type"
              style={{ top: filterPanelBox.top, left: filterPanelBox.left }}
            >
              {visibleFilters.map((option) => {
                const isActive = option.id === filter;

                return (
                  <button
                    key={option.id}
                    type="button"
                    role="option"
                    className={styles.filterOption}
                    aria-selected={isActive}
                    data-active={isActive}
                    onClick={() => applyFilter(option.id)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}

      {visibleProjects.length === 0 ? (
        <p className={styles.empty}>No projects in this type.</p>
      ) : (
        <div ref={indexBodyRef} className={styles.indexBody}>
          {isList ? (
            <div
              key="list"
              ref={isList ? tableRef : undefined}
              className={styles.table}
              style={
                {
                  "--w-ms": `${wTiming.sweepMs}ms`,
                  "--w-write-ms": `${wTiming.writeMs}ms`,
                  "--w-scale": wTiming.scale,
                } as CSSProperties
              }
              data-outgoing={leaving ? "true" : undefined}
              data-mobile-list={isMobile ? "true" : undefined}
              data-hovering={isList && listHovering ? "true" : undefined}
              onPointerMove={isList ? handleTablePointerMove : undefined}
              onPointerLeave={isList ? handleTablePointerLeave : undefined}
              onBlurCapture={isList ? handleTableBlur : undefined}
            >
              <div role="list" aria-label={`${projectFilterLabel(filter)} projects`}>
              {visibleProjects.map((project, index) => {
                const isActive = project.slug === activeSlug;
                const wSpan = Math.min(visibleProjects.length, wRows);

                return (
                  <IntentPrefetchLink
                    key={project.slug}
                    href={`/projects/${project.slug}`}
                    className={styles.row}
                    data-slug={project.slug}
                    role="listitem"
                    style={
                      {
                        "--item-index": Math.min(index, VIEW_ENTER_STAGGER_CAP),
                        /* 0 on the first row, 1 on the last: how far down the "W" this row sits. */
                        "--w-t": wSpan > 1 ? Math.min(1, index / (wSpan - 1)) : 0,
                      } as CSSProperties
                    }
                    data-active={
                      isActive && (!isMobile || (pinList && listPinActive)) ? "true" : undefined
                    }
                    aria-label={`${project.title}, ${project.descriptor}`}
                    nativeNavigation
                    tabIndex={!isList ? -1 : undefined}
                    onPointerEnter={(event) => {
                      if (!isList || event.pointerType !== "mouse" || isMobile) {
                        return;
                      }

                      activateRow(project.slug);
                      movePreviewToward(event.clientX, event.clientY);
                    }}
                    onFocus={() => handleRowFocus(project.slug)}
                    ref={isList ? (node) => setRowNode(project.slug, node) : undefined}
                  >
                    <span className={styles.wBar} aria-hidden="true">
                      <span className={styles.wCover} />
                      <span className={styles.wStroke} data-stroke="1" />
                      <span className={styles.wStroke} data-stroke="2" />
                      <span className={styles.wStroke} data-stroke="3" />
                      <span className={styles.wStroke} data-stroke="4" />
                    </span>
                    <span className={styles.identity}>
                      <span className={styles.name} data-view-morph-title="">
                        {project.title}
                      </span>
                      <span className={styles.descriptorMobile} data-work-morph-rest="">
                        {project.descriptor}
                      </span>
                    </span>
                    <span className={styles.descriptor} data-work-morph-rest="">
                      {project.descriptor}
                    </span>
                    <span className={styles.year} data-work-morph-rest="">
                      {project.year}
                    </span>
                  </IntentPrefetchLink>
                );
              })}
              </div>
            </div>
          ) : null}
          {!isList ? (
            <div
              key="grid"
              ref={!isList ? gridRef : undefined}
              className={styles.grid}
              data-view={view}
              data-outgoing={leaving ? "true" : undefined}
              aria-label={`${projectFilterLabel(filter)} projects`}
            >
              {visibleProjects.map((project, index) => (
                <div
                  key={project.slug}
                  className={styles.staggerItem}
                  data-slug={project.slug}
                  style={{ "--item-index": Math.min(index, VIEW_ENTER_STAGGER_CAP) } as CSSProperties}
                >
                  <ProjectCard
                    project={project}
                    index={index}
                    immediate
                    visible
                    imagePreload={index === 0}
                    loading={index < 2 ? "eager" : "lazy"}
                    cardRef={!isList ? (node) => setGridItemNode(project.slug, node) : undefined}
                  />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}
      </div>

      {hasMounted &&
      isMobile &&
      isList &&
      activeProject &&
      activeMedia
        ? createPortal(
            <IntentPrefetchLink
              key="docked-list"
              ref={dockedPreviewRef}
              href={`/projects/${activeProject.slug}`}
              className={styles.preview}
              data-docked="true"
              data-slug={activeProject.slug}
              data-work-morph-rest=""
              data-intro={!previewIntroDone && !previewDismissed ? "true" : undefined}
              data-outgoing={leaving ? "true" : undefined}
              data-hidden={previewDismissed ? "true" : undefined}
              aria-hidden={previewDismissed ? true : undefined}
              tabIndex={previewDismissed ? -1 : undefined}
              aria-label={`${activeProject.title}, explore project`}
              nativeNavigation
              onClick={handleDockedPreviewClick}
              style={
                {
                  "--preview-w": String(activeProject.thumbnail.desktop.width),
                  "--preview-h": String(activeProject.thumbnail.desktop.height),
                  "--preview-intro-delay": `${previewIntroDelayMs / 1000}s`,
                } as CSSProperties
              }
            >
              {previewIntroDone && !previewDismissed ? (
                <span className={styles.previewHint} aria-hidden="true">
                  <span className={styles.previewHintFrost} />
                  <span className={styles.previewHintInk}>
                    swipe to hide
                    <span className={styles.previewHintArrow}>→</span>
                  </span>
                </span>
              ) : null}
              <span className={styles.previewFrame}>
                {previewPrevious && previousMedia ? (
                  <span className={styles.previewLayer} data-layer="out">
                    <ProjectMedia
                      media={previousMedia}
                      alt=""
                      className={styles.previewMedia}
                      fill
                      fit="contain"
                      sizes={PROJECT_INDEX_PREVIEW_IMAGE_SIZES}
                      loading="eager"
                      reveal="instant"
                      holdVideo
                    />
                  </span>
                ) : null}
                <span className={styles.previewLayer} data-layer={previewPrevious ? "in" : "static"}>
                  <ProjectMedia
                    media={activeMedia}
                    alt=""
                    className={styles.previewMedia}
                    fill
                    fit="contain"
                    sizes={PROJECT_INDEX_PREVIEW_IMAGE_SIZES}
                    imagePreload
                    loading="eager"
                    reveal="instant"
                    videoDelayMs={PREVIEW_VIDEO_DWELL_MS}
                  />
                </span>
              </span>
            </IntentPrefetchLink>,
            document.body,
          )
        : null}

      {hasMounted && showFollowPreview && activeProject && activeMedia
        ? createPortal(
            <div
              ref={followPreviewRef}
              className={styles.preview}
              data-docked="false"
              aria-hidden="true"
              style={
                {
                  "--preview-w": String(activeProject.thumbnail.desktop.width),
                  "--preview-h": String(activeProject.thumbnail.desktop.height),
                } as CSSProperties
              }
            >
              <ProjectMedia
                media={activeMedia}
                alt=""
                className={styles.previewMedia}
                fill
                fit="contain"
                sizes={PROJECT_INDEX_PREVIEW_IMAGE_SIZES}
                imagePreload
                loading="eager"
                reveal="instant"
                videoDelayMs={PREVIEW_VIDEO_DWELL_MS}
              />
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}
