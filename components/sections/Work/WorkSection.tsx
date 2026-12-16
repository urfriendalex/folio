"use client";

import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useRouter } from "next/navigation";
import { RevealLines } from "@/components/motion/RevealLines/RevealLines";
import { ScrollReveal } from "@/components/motion/ScrollReveal/ScrollReveal";
import revealStyles from "@/components/motion/shared/reveal.module.scss";
import { IntentPrefetchLink } from "@/components/navigation/IntentPrefetchLink";
import type { ProjectSummary } from "@/content/projects/types";
import { ProjectCard } from "@/components/ui/ProjectCard/ProjectCard";
import {
  coerceProjectGridView,
  readProjectLayout,
  writeProjectLayout,
} from "@/lib/projectLayout";
import { resolveEase } from "@/lib/motion";
import { useRestoredScrollBypass } from "@/lib/restoredScroll";
import { warmRoutes } from "@/lib/routeWarmup";
import { useWorkRevealOnView } from "@/lib/useWorkRevealOnView";
import styles from "./WorkSection.module.scss";

type WorkSectionProps = {
  projects: ProjectSummary[];
};

type GridView = "stack" | "wide" | "regular";

/* Above 13–14" laptop CSS widths (~1440–1512). 16" / external / XL only. */
const SUPER_WIDE_QUERY = "(min-width: 100rem)";

const viewOptions: Array<{
  view: GridView;
  label: string;
  columns: number;
  rows: number;
  variant: "bars" | "grid";
  widthRatio: number;
  heightRatio: number;
  gapRatio: number;
}> = [
  {
    view: "stack",
    label: "One column grid on desktop",
    columns: 1,
    rows: 2,
    variant: "grid",
    widthRatio: 0.5,
    heightRatio: 0.48,
    gapRatio: 0.09,
  },
  {
    view: "wide",
    label: "One column grid on mobile, two column grid on desktop",
    columns: 2,
    rows: 2,
    variant: "grid",
    widthRatio: 0.5,
    heightRatio: 0.48,
    gapRatio: 0.092,
  },
  {
    view: "regular",
    label: "Two column grid on mobile, three column grid on desktop",
    columns: 3,
    rows: 2,
    variant: "grid",
    widthRatio: 0.5,
    heightRatio: 0.48,
    gapRatio: 0.095,
  },
];

const WORK_SECTION_REVEAL_OPTIONS = {
  rootMargin: "0px",
  threshold: 0,
} as const;

const WORK_CHROME_STAGGER_STEP_MS = 56;
/** Title and grid selector share one line-mask timeline: title first, selector one step behind. */
const WORK_HEADER_LINE_STEP_MS = 90;
const WORK_HEADER_LINE_TOTAL = 2;
const WORK_CARD_STAGGER_OFFSET = 2;
const WORK_TITLE = "Selected projects";

export function WorkSection({ projects }: WorkSectionProps) {
  const [view, setView] = useState<GridView>("wide");
  const router = useRouter();

  /* The routes these cards and "View all projects" lead to, asked for before any card clip starts
     (clips wait for it, see `routeWarmup`). The cards' clips are megabytes each and begin as the section
     nears the viewport, which is exactly when a visitor is about to click one: a route requested then
     queued behind them. */
  useEffect(
    () => warmRoutes(router, [...projects.map((project) => `/projects/${project.slug}`), "/projects"]),
    [projects, router],
  );
  // Must match SSR: never read viewport in useState initializer or server/desktop
  // and client/mobile first paints diverge and React hydration fails.
  const cardRefs = useRef(new Map<string, HTMLElement>());
  const previousRectsRef = useRef(new Map<string, DOMRect>());
  const hasMountedRef = useRef(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const skipEntranceReveal = useRestoredScrollBypass();
  const workSectionRevealVisible = useWorkRevealOnView(sectionRef, {
    ...WORK_SECTION_REVEAL_OPTIONS,
    observerDisabled: skipEntranceReveal,
  });
  /** Restored scroll / reload mid-page: show immediately. Otherwise section-level timeline + intersection. */
  const workRevealVisible = skipEntranceReveal ? true : workSectionRevealVisible;

  const setCardNode = (slug: string, node: HTMLElement | null) => {
    if (node) {
      cardRefs.current.set(slug, node);
      return;
    }

    cardRefs.current.delete(slug);
  };

  const captureRects = () => {
    const rects = new Map<string, DOMRect>();

    projects.forEach((project) => {
      const node = cardRefs.current.get(project.slug);
      if (node) {
        rects.set(project.slug, node.getBoundingClientRect());
      }
    });

    return rects;
  };

  useLayoutEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    const previousRects = previousRectsRef.current;

    if (!previousRects.size || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      previousRects.clear();
      return;
    }

    projects.forEach((project) => {
      const node = cardRefs.current.get(project.slug);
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
  }, [projects, view]);

  useEffect(() => {
    const mobileQuery = window.matchMedia("(max-width: 48rem)");
    const superWideQuery = window.matchMedia(SUPER_WIDE_QUERY);
    let restored = false;

    const syncViewport = () => {
      const mobile = mobileQuery.matches;
      const superWide = superWideQuery.matches;
      const viewport = { mobile, superWide };

      setView((currentView) => {
        const source = restored ? currentView : readProjectLayout().grid;
        restored = true;
        const next = coerceProjectGridView(source, viewport);
        if (next !== source) {
          writeProjectLayout({ grid: next });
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

  return (
    <section ref={sectionRef} id="work" className={styles.section}>
      <div className={`page-shell ${styles.inner}`}>
        <header className={styles.header}>
          <RevealLines
            as="h2"
            className={styles.title}
            immediate={skipEntranceReveal}
            text={WORK_TITLE}
            measureLines={false}
            stepMs={WORK_HEADER_LINE_STEP_MS}
            total={WORK_HEADER_LINE_TOTAL}
            visible={workRevealVisible}
          />
          <div
            className={`${revealStyles.root} ${styles.viewSwitchReveal}`}
            data-mode="lines"
            data-immediate={skipEntranceReveal ? "true" : undefined}
            data-visible={workRevealVisible}
            style={
              {
                "--reveal-step": `${WORK_HEADER_LINE_STEP_MS}ms`,
                "--reveal-total": WORK_HEADER_LINE_TOTAL,
              } as CSSProperties
            }
          >
            <span className={revealStyles.tokenClip}>
              <span
                className={revealStyles.token}
                style={{ "--token-index": 1 } as CSSProperties}
              >
                  <div className={styles.viewSwitch} role="group" aria-label="Project grid layout">
                    {viewOptions.map((option) => {
                      const isActive = option.view === view;

                      return (
                        <button
                          key={option.view}
                          type="button"
                          className={styles.viewButton}
                          data-layout={option.view}
                          data-active={isActive}
                          aria-pressed={isActive}
                          aria-label={option.label}
                          onClick={() => {
                            if (isActive) {
                              return;
                            }

                            previousRectsRef.current = captureRects();
                            writeProjectLayout({ view: option.view, grid: option.view });
                            startTransition(() => {
                              setView(option.view);
                            });
                          }}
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
              </span>
            </span>
          </div>
        </header>
        <div className={styles.grid} data-view={view} aria-label="Selected projects">
          {projects.map((project, index) => (
            <ProjectCard
              key={project.slug}
              project={project}
              index={index}
              immediate={skipEntranceReveal}
              visible={workRevealVisible}
              staggerIndexOffset={WORK_CARD_STAGGER_OFFSET}
              /* Below the hero: a clip is fetched in full once its card is seen, not for every visit. */
              videoPreload="whenSeen"
              cardRef={(node) => setCardNode(project.slug, node)}
            />
          ))}
        </div>
        <ScrollReveal
          className={styles.allProjectsWrap}
          immediate={skipEntranceReveal}
          visible={workRevealVisible}
          staggerIndex={WORK_CARD_STAGGER_OFFSET + projects.length}
          staggerStepMs={WORK_CHROME_STAGGER_STEP_MS}
        >
          <IntentPrefetchLink href="/projects" className={`link-underline ${styles.allProjects}`}>
            View all projects
            <span className={styles.allProjectsArrow} aria-hidden="true">
              →
            </span>
          </IntentPrefetchLink>
        </ScrollReveal>
      </div>
    </section>
  );
}
