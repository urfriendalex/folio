"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { SCHEDULE_CALL_HASH } from "@/components/booking/calBooking";
import { AboutOverlayContent } from "@/content/about";
import { contactContent, formatCopyrightLine } from "@/content/contact";
import type { ProjectEntry } from "@/content/projects/types";
import { RevealLines } from "@/components/motion/RevealLines/RevealLines";
import { usePretextLines } from "@/components/motion/shared/usePretextLines";
import { PixelText } from "@/components/type/PixelText/PixelText";
import { lockInternalHyphenWrapping } from "@/lib/lockInternalHyphenWrapping";
import { Overlay } from "./Overlay";
import styles from "./OverlayProvider.module.scss";

const ProjectFullInfoOverlay = dynamic(() =>
  import("@/components/projects/ProjectFullInfoOverlay").then((mod) => ({
    default: mod.ProjectFullInfoOverlay,
  })),
);

const CalBookingOverlayContent = dynamic(() =>
  import("@/components/booking/CalBookingOverlayContent").then((mod) => ({
    default: mod.CalBookingOverlayContent,
  })),
);

type OverlayType = "about" | "contact" | "project" | "booking" | null;
type OpenOverlayType = Exclude<OverlayType, "project" | null>;

/** `history.state` flag: an overlay modal session is on the stack (browser Back should close it). */
const FOLIO_OVERLAY_HISTORY_KEY = "folioOverlay" as const;

function peekLocationHash(): string {
  if (typeof window === "undefined") {
    return "";
  }

  return window.location.hash.replace(/^#/, "");
}

function buildScheduleCallHref(): string {
  const url = new URL(window.location.href);
  url.hash = SCHEDULE_CALL_HASH;
  return url.toString();
}

/** Clears `#schedule-call` after a deep-linked booking close (no owned history entry). */
function stripScheduleCallHashIfPresent(): void {
  if (typeof window === "undefined") {
    return;
  }

  if (peekLocationHash() !== SCHEDULE_CALL_HASH) {
    return;
  }

  const url = new URL(window.location.href);
  url.hash = "";
  window.history.replaceState(window.history.state, "", url.toString());
}

function resolveOverlayHistoryHref(overlayType: OverlayType): string {
  if (overlayType === "booking") {
    return buildScheduleCallHref();
  }

  if (peekLocationHash() === SCHEDULE_CALL_HASH) {
    const url = new URL(window.location.href);
    url.hash = "";
    return url.toString();
  }

  return window.location.href;
}

function augmentOverlayHistoryStack(
  replace: boolean,
  sealRef: { current: boolean },
  overlayType: OverlayType,
) {
  if (typeof window === "undefined") {
    return;
  }

  // Shared `/#schedule-call` links already have the hash — open without stacking another entry.
  if (overlayType === "booking" && !replace && peekLocationHash() === SCHEDULE_CALL_HASH) {
    return;
  }

  const prev = window.history.state;
  const base =
    prev && typeof prev === "object" && !Array.isArray(prev)
      ? { ...(prev as Record<string, unknown>) }
      : {};
  const next = { ...base, [FOLIO_OVERLAY_HISTORY_KEY]: true };
  const href = resolveOverlayHistoryHref(overlayType);

  if (replace) {
    window.history.replaceState(next, "", href);
  } else {
    window.history.pushState(next, "", href);
  }

  sealRef.current = true;
}

type OverlayContextValue = {
  activeOverlay: OverlayType;
  closeOverlay: () => void;
  openAbout: () => void;
  openCalBooking: () => void;
  openContactForm: () => void;
  openProjectFullInfo: (project: ProjectEntry) => void;
};

const OverlayContext = createContext<OverlayContextValue | null>(null);

export function useOverlay() {
  const context = useContext(OverlayContext);

  if (!context) {
    throw new Error("useOverlay must be used within OverlayProvider");
  }

  return context;
}

type OverlayProviderProps = {
  children: ReactNode;
};

const ABOUT_REVEAL_STEP_MS = 28;
const ABOUT_EXIT_SPEED_FACTOR = 3;
const ABOUT_TOKEN_OPACITY_MS = 460;
const ABOUT_TOKEN_TRANSFORM_MS = 620;
const ABOUT_EXIT_STEP_MS = ABOUT_REVEAL_STEP_MS / ABOUT_EXIT_SPEED_FACTOR;
const ABOUT_TOKEN_EXIT_OPACITY_MS = ABOUT_TOKEN_OPACITY_MS / ABOUT_EXIT_SPEED_FACTOR;
const ABOUT_TOKEN_EXIT_TRANSFORM_MS = ABOUT_TOKEN_TRANSFORM_MS / ABOUT_EXIT_SPEED_FACTOR;
const ABOUT_EXIT_BUFFER_MS = 80;
const BASE_OVERLAY_EXIT_MS = 420;
const ABOUT_FOOTER_COUNT = 3;
/* The lead is one flowing paragraph but occupies at least two reveal lines on desktop. */
const ABOUT_INTRO_COUNT = 2;
const META_LINE_DRAW_MS = 560;
const ABOUT_LEAD_TEXT = `${AboutOverlayContent.intro} ${AboutOverlayContent.description}`;
const ABOUT_LEAD_NORMALIZED = lockInternalHyphenWrapping(ABOUT_LEAD_TEXT);
const ABOUT_LEAD_PRIMARY_LENGTH = lockInternalHyphenWrapping(AboutOverlayContent.intro).length;

/** Rough token count for stagger (RevealLines line tokens); keeps meta/footer offsets in sync with the about body. */
function estimateAboutLineTokens(text: string): number {
  return text.split("\n").reduce((sum, chunk) => sum + Math.max(1, Math.ceil(chunk.length / 48)), 0);
}

let aboutSequenceCursor = ABOUT_INTRO_COUNT;
aboutSequenceCursor += estimateAboutLineTokens(AboutOverlayContent.description);
const ABOUT_DETAILS_OFFSET = aboutSequenceCursor;

/** Horizontal stagger between column rule draws (overlap OK — next column need not wait for the previous). */
const META_COLUMN_STAGGER_MS = 88;
const META_COLUMN_EXIT_STAGGER_MS = META_COLUMN_STAGGER_MS / ABOUT_EXIT_SPEED_FACTOR;
/** Small gap after each rule starts before that column’s label + list begin (does not wait for the 560ms draw). */
const META_TEXT_GAP_MS = 44;
const META_LINE_DRAW_EXIT_MS = META_LINE_DRAW_MS / ABOUT_EXIT_SPEED_FACTOR;

const { detailSequences: ABOUT_DETAIL_SEQUENCES, footerOffset: ABOUT_FOOTER_OFFSET } = (() => {
  let cursor = ABOUT_DETAILS_OFFSET;
  const metaBaseMs = ABOUT_DETAILS_OFFSET * ABOUT_REVEAL_STEP_MS;
  const partial = AboutOverlayContent.details.map((detail, colIndex) => {
    const lineEnterDelayMs = metaBaseMs + colIndex * META_COLUMN_STAGGER_MS;

    const titleEst = estimateAboutLineTokens(detail.label);
    const titleOffset = cursor;
    const titleTargetMs = lineEnterDelayMs + META_TEXT_GAP_MS;
    const titleRevealDelayMs = Math.round(titleTargetMs - titleOffset * ABOUT_REVEAL_STEP_MS);
    cursor += titleEst;

    let lastBlockEndMs =
      titleOffset * ABOUT_REVEAL_STEP_MS +
      titleRevealDelayMs +
      Math.max(0, titleEst - 1) * ABOUT_REVEAL_STEP_MS;

    const itemOffsets: number[] = [];
    const itemRevealDelaysMs: number[] = [];

    for (const item of detail.items) {
      const est = estimateAboutLineTokens(item);
      const itemOffset = cursor;
      const itemTargetMs = lastBlockEndMs + ABOUT_REVEAL_STEP_MS;
      const itemRevealDelayMs = Math.round(itemTargetMs - itemOffset * ABOUT_REVEAL_STEP_MS);
      itemOffsets.push(itemOffset);
      itemRevealDelaysMs.push(itemRevealDelayMs);
      cursor += est;
      lastBlockEndMs =
        itemOffset * ABOUT_REVEAL_STEP_MS +
        itemRevealDelayMs +
        Math.max(0, est - 1) * ABOUT_REVEAL_STEP_MS;
    }

    return {
      colIndex,
      detail,
      titleOffset,
      titleRevealDelayMs,
      itemOffsets,
      itemRevealDelaysMs,
      lineEnterDelayMs,
    };
  });

  const detailSequences = partial.map((d) => ({
    ...d,
    lineExitDelayMs: (partial.length - d.colIndex - 1) * META_COLUMN_EXIT_STAGGER_MS,
  }));

  return { detailSequences, footerOffset: cursor };
})();
const ABOUT_SEQUENCE_TOTAL = ABOUT_FOOTER_OFFSET + ABOUT_FOOTER_COUNT;
const ABOUT_OVERLAY_EXIT_MS =
  (ABOUT_SEQUENCE_TOTAL - 1) * ABOUT_EXIT_STEP_MS +
  ABOUT_TOKEN_EXIT_TRANSFORM_MS +
  ABOUT_EXIT_BUFFER_MS;
const OVERLAY_BLUR_PENDING_CLASS = "is-overlay-blur-pending";
const OVERLAY_BLUR_CLOSING_CLASS = "is-overlay-blur-closing";
const ABOUT_MOTION_STYLE = {
  "--reveal-step-out": `${ABOUT_EXIT_STEP_MS}ms`,
  "--reveal-line-opacity-ms": `${ABOUT_TOKEN_OPACITY_MS}ms`,
  "--reveal-line-opacity-out-ms": `${ABOUT_TOKEN_EXIT_OPACITY_MS}ms`,
  "--reveal-line-transform-ms": `${ABOUT_TOKEN_TRANSFORM_MS}ms`,
  "--reveal-line-transform-out-ms": `${ABOUT_TOKEN_EXIT_TRANSFORM_MS}ms`,
  "--meta-line-duration-in": `${META_LINE_DRAW_MS}ms`,
  "--meta-line-duration-out": `${META_LINE_DRAW_EXIT_MS}ms`,
} as CSSProperties;

const COPYRIGHT_LINE = formatCopyrightLine(
  new Date().getFullYear(),
  contactContent.footerLegalEntity,
);

function splitAboutLeadLines(lines: string[]) {
  let searchFrom = 0;

  return lines.map((line) => {
    const foundAt = ABOUT_LEAD_NORMALIZED.indexOf(line, searchFrom);
    const start = foundAt >= 0 ? foundAt : searchFrom;
    const end = start + line.length;
    searchFrom = end;

    if (end <= ABOUT_LEAD_PRIMARY_LENGTH) {
      return { primary: line, muted: "" };
    }

    if (start >= ABOUT_LEAD_PRIMARY_LENGTH) {
      return { primary: "", muted: line };
    }

    const splitAt = ABOUT_LEAD_PRIMARY_LENGTH - start;
    return {
      primary: line.slice(0, splitAt),
      muted: line.slice(splitAt),
    };
  });
}

function AboutLead({ visible }: { visible: boolean }) {
  const leadRef = useRef<HTMLElement | null>(null);
  const lines = usePretextLines(ABOUT_LEAD_TEXT, leadRef, "normal", true);
  const fragments = splitAboutLeadLines(lines);

  return (
    <RevealLines
      as="p"
      className={styles.aboutLeadText}
      elementRef={leadRef}
      lines={lines}
      text={ABOUT_LEAD_TEXT}
      offset={0}
      stepMs={ABOUT_REVEAL_STEP_MS}
      total={ABOUT_SEQUENCE_TOTAL}
      visible={visible}
      renderToken={(_, index) => {
        const fragment = fragments[index];
        if (!fragment) {
          return null;
        }

        return (
          <>
            {fragment.primary}
            {fragment.muted ? (
              <span className={styles.aboutLeadMuted}>{fragment.muted}</span>
            ) : null}
          </>
        );
      }}
    />
  );
}

function setPendingBlurHandoff() {
  document.documentElement.classList.add(OVERLAY_BLUR_PENDING_CLASS);
}

function clearPendingBlurHandoff() {
  document.documentElement.classList.remove(OVERLAY_BLUR_PENDING_CLASS);
}

function setClosingBlurHandoff() {
  document.documentElement.classList.add(OVERLAY_BLUR_CLOSING_CLASS);
}

function clearClosingBlurHandoff() {
  document.documentElement.classList.remove(OVERLAY_BLUR_CLOSING_CLASS);
}

function ContactOverlayContent() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    setStatus("sending");
    setMessage("");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          message: formData.get("message"),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string; ok?: boolean };

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error ?? "Could not send your message. Please email directly.");
      }

      form.reset();
      setStatus("sent");
      setMessage("Message sent. I will get back to you soon.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Could not send your message. Please email directly.");
    }
  }, []);

  return (
    <div className={styles.contactOverlay}>
      <div className={styles.contactLead}>
        <span className="section-label">Get in touch</span>
        <PixelText as="h2" className={styles.contactTitle} text="LET'S TALK" pixelFrom={62} />
        <p>
          Start with a short note. If forms are not your thing, email or socials work just as well.
        </p>
        <div className={styles.metaLinks}>
          <a href={`mailto:${contactContent.email}`} className="text-link">
            {contactContent.email}
          </a>
          <a href={contactContent.instagram} className="text-link">
            Instagram
          </a>
          <a href={contactContent.github} className="text-link">
            GitHub
          </a>
          <a href={contactContent.linkedin} className="text-link">
            LinkedIn
          </a>
        </div>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.field}>
          <span>Name</span>
          <input type="text" name="name" placeholder="Your name" required autoComplete="name" />
        </label>
        <label className={styles.field}>
          <span>Email</span>
          <input type="email" name="email" placeholder="you@example.com" required autoComplete="email" />
        </label>
        <label className={styles.field}>
          <span>Message</span>
          <textarea name="message" placeholder="Project, collaboration, idea." required />
        </label>
        <button type="submit" className="pill-button" disabled={status === "sending"}>
          {status === "sending" ? "Sending" : "Send"}
        </button>
        {message ? (
          <p role={status === "error" ? "alert" : "status"} aria-live="polite">
            {message}
          </p>
        ) : null}
      </form>
    </div>
  );
}

export function OverlayProvider({ children }: OverlayProviderProps) {
  const [activeOverlay, setActiveOverlay] = useState<OverlayType>(null);
  const [projectOverlay, setProjectOverlay] = useState<ProjectEntry | null>(null);
  const [overlayVisible, setOverlayVisible] = useState(false);
  const [overlayContentVisible, setOverlayContentVisible] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);
  const closeShellTimerRef = useRef<number | null>(null);
  const closeUnmountTimerRef = useRef<number | null>(null);
  const openFrameRef = useRef<number | null>(null);
  const openContentFrameRef = useRef<number | null>(null);
  /** We pushed/replaced a history entry for the open overlay — Back / Escape / close should `history.back()` so gestures match. */
  const overlayHistorySealRef = useRef(false);
  const activeOverlayRef = useRef<OverlayType>(null);
  const performCloseOverlayRef = useRef<() => void>(() => {});

  useLayoutEffect(() => {
    activeOverlayRef.current = activeOverlay;
  }, [activeOverlay]);

  useEffect(() => {
    return () => {
      clearPendingBlurHandoff();
      clearClosingBlurHandoff();

      if (closeShellTimerRef.current) {
        window.clearTimeout(closeShellTimerRef.current);
      }

      if (closeUnmountTimerRef.current) {
        window.clearTimeout(closeUnmountTimerRef.current);
      }

      if (openFrameRef.current) {
        window.cancelAnimationFrame(openFrameRef.current);
      }

      if (openContentFrameRef.current) {
        window.cancelAnimationFrame(openContentFrameRef.current);
      }
    };
  }, []);

  const clearOverlayTimers = useCallback(() => {
    if (closeShellTimerRef.current) {
      window.clearTimeout(closeShellTimerRef.current);
      closeShellTimerRef.current = null;
    }

    if (closeUnmountTimerRef.current) {
      window.clearTimeout(closeUnmountTimerRef.current);
      closeUnmountTimerRef.current = null;
    }

    if (openFrameRef.current) {
      window.cancelAnimationFrame(openFrameRef.current);
      openFrameRef.current = null;
    }

    if (openContentFrameRef.current) {
      window.cancelAnimationFrame(openContentFrameRef.current);
      openContentFrameRef.current = null;
    }
  }, []);

  const performCloseOverlay = useCallback(() => {
    if (!activeOverlay) {
      clearPendingBlurHandoff();
      clearClosingBlurHandoff();
      return;
    }

    const closingOverlay = activeOverlay;

    if (closingOverlay === "about") {
      window.dispatchEvent(new CustomEvent("folio:before-about-close"));
    }

    clearOverlayTimers();
    clearPendingBlurHandoff();
    setClosingBlurHandoff();
    setOverlayContentVisible(false);

    const finishClose = () => {
      clearPendingBlurHandoff();
      clearClosingBlurHandoff();
      setActiveOverlay(null);
      setProjectOverlay(null);
      setOverlayVisible(false);
      setOverlayContentVisible(false);
      closeUnmountTimerRef.current = null;

      if (closingOverlay === "booking") {
        stripScheduleCallHashIfPresent();
      }

      window.requestAnimationFrame(() => {
        triggerRef.current?.focus({ preventScroll: true });
      });
    };

    if (closingOverlay === "about") {
      closeShellTimerRef.current = window.setTimeout(() => {
        setOverlayVisible(false);
        closeShellTimerRef.current = null;
      }, ABOUT_OVERLAY_EXIT_MS);

      closeUnmountTimerRef.current = window.setTimeout(
        finishClose,
        ABOUT_OVERLAY_EXIT_MS + BASE_OVERLAY_EXIT_MS,
      );
      return;
    }

    setOverlayVisible(false);
    closeUnmountTimerRef.current = window.setTimeout(finishClose, BASE_OVERLAY_EXIT_MS);
  }, [activeOverlay, clearOverlayTimers]);

  useLayoutEffect(() => {
    performCloseOverlayRef.current = performCloseOverlay;
  }, [performCloseOverlay]);

  const dismissOverlay = useCallback(() => {
    if (overlayHistorySealRef.current) {
      window.history.back();
      return;
    }

    performCloseOverlay();
  }, [performCloseOverlay]);

  const presentOverlayShell = useCallback(
    (type: OverlayType, project: ProjectEntry | null = null) => {
      clearOverlayTimers();
      setPendingBlurHandoff();
      clearClosingBlurHandoff();
      triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setProjectOverlay(project);
      setActiveOverlay(type);
      setOverlayVisible(false);
      setOverlayContentVisible(false);
      openFrameRef.current = window.requestAnimationFrame(() => {
        setOverlayVisible(true);
        openFrameRef.current = null;
        openContentFrameRef.current = window.requestAnimationFrame(() => {
          setOverlayContentVisible(true);
          openContentFrameRef.current = null;
        });
      });
    },
    [clearOverlayTimers],
  );

  const openOverlay = useCallback(
    (type: OpenOverlayType) => {
      const wasAlreadyOpen = activeOverlay !== null;
      presentOverlayShell(type);
      augmentOverlayHistoryStack(wasAlreadyOpen, overlayHistorySealRef, type);
    },
    [activeOverlay, presentOverlayShell],
  );

  const openProjectFullInfo = useCallback(
    (project: ProjectEntry) => {
      const wasAlreadyOpen = activeOverlay !== null;
      presentOverlayShell("project", project);
      augmentOverlayHistoryStack(wasAlreadyOpen, overlayHistorySealRef, "project");
    },
    [activeOverlay, presentOverlayShell],
  );

  const openBookingFromUrl = useCallback(() => {
    if (activeOverlayRef.current === "booking") {
      return;
    }

    presentOverlayShell("booking");
  }, [presentOverlayShell]);

  const openBookingFromUrlRef = useRef(openBookingFromUrl);
  useLayoutEffect(() => {
    openBookingFromUrlRef.current = openBookingFromUrl;
  }, [openBookingFromUrl]);

  useEffect(() => {
    const onPopState = () => {
      overlayHistorySealRef.current = false;

      if (peekLocationHash() === SCHEDULE_CALL_HASH) {
        openBookingFromUrlRef.current();
        return;
      }

      if (!activeOverlayRef.current) {
        return;
      }

      performCloseOverlayRef.current();
    };

    window.addEventListener("popstate", onPopState);

    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  /** Deep link: `/#schedule-call` (or any path with that hash) opens the booking overlay. */
  useLayoutEffect(() => {
    if (peekLocationHash() !== SCHEDULE_CALL_HASH) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      openBookingFromUrl();
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [openBookingFromUrl]);

  const openAbout = useCallback(() => openOverlay("about"), [openOverlay]);
  const openCalBooking = useCallback(() => openOverlay("booking"), [openOverlay]);
  const openContactForm = useCallback(() => openOverlay("contact"), [openOverlay]);
  const overlayContextValue = useMemo<OverlayContextValue>(
    () => ({
      activeOverlay,
      closeOverlay: dismissOverlay,
      openAbout,
      openCalBooking,
      openContactForm,
      openProjectFullInfo,
    }),
    [
      activeOverlay,
      dismissOverlay,
      openAbout,
      openCalBooking,
      openContactForm,
      openProjectFullInfo,
    ],
  );

  return (
    <OverlayContext.Provider value={overlayContextValue}>
      {children}
      {activeOverlay === "about" ? (
        <Overlay
          onClose={dismissOverlay}
          title="Information"
          variant="immersive"
          showTitle={false}
          visible={overlayVisible}
          contentVisible={overlayContentVisible}
          contentFlush
        >
          <div
            className={styles.about}
            data-content-visible={overlayContentVisible}
            style={ABOUT_MOTION_STYLE}
          >
            <div className={styles.aboutScroll} data-lenis-prevent="">
              <div className={styles.aboutTop}>
                <div className={styles.aboutLead}>
                  <AboutLead visible={overlayContentVisible} />
                </div>
              </div>

              <div className={styles.aboutSheet}>
                <div
                  className={styles.aboutRule}
                  aria-hidden="true"
                  style={
                    {
                      "--meta-line-enter-delay": `${ABOUT_DETAIL_SEQUENCES[0]?.lineEnterDelayMs ?? 0}ms`,
                      "--meta-line-exit-delay": `${ABOUT_DETAIL_SEQUENCES[0]?.lineExitDelayMs ?? 0}ms`,
                    } as CSSProperties
                  }
                />
                <div className={styles.metaGrid}>
                  {ABOUT_DETAIL_SEQUENCES.map(
                    ({
                      detail,
                      itemOffsets,
                      itemRevealDelaysMs,
                      titleOffset,
                      titleRevealDelayMs,
                      lineEnterDelayMs,
                      lineExitDelayMs,
                    }) => (
                      <section
                        key={detail.label}
                        className={styles.metaBlock}
                        style={
                          {
                            "--meta-line-enter-delay": `${lineEnterDelayMs}ms`,
                            "--meta-line-exit-delay": `${lineExitDelayMs}ms`,
                          } as CSSProperties
                        }
                      >
                        <RevealLines
                          as="span"
                          className={`section-label ${styles.metaTitle}`}
                          text={detail.label}
                          offset={titleOffset}
                          revealDelayMs={titleRevealDelayMs}
                          stepMs={ABOUT_REVEAL_STEP_MS}
                          total={ABOUT_SEQUENCE_TOTAL}
                          visible={overlayContentVisible}
                        />
                        <ul>
                          {detail.items.map((item, itemIndex) => (
                            <RevealLines
                              key={item}
                              as="li"
                              className={styles.metaItem}
                              text={item}
                              offset={itemOffsets[itemIndex]}
                              revealDelayMs={itemRevealDelaysMs[itemIndex]}
                              stepMs={ABOUT_REVEAL_STEP_MS}
                              total={ABOUT_SEQUENCE_TOTAL}
                              visible={overlayContentVisible}
                            />
                          ))}
                        </ul>
                      </section>
                    ),
                  )}
                  <div
                    className={styles.aboutRuleMid}
                    aria-hidden="true"
                    style={
                      {
                        "--meta-line-enter-delay": `${ABOUT_DETAIL_SEQUENCES[1]?.lineEnterDelayMs ?? 0}ms`,
                        "--meta-line-exit-delay": `${ABOUT_DETAIL_SEQUENCES[1]?.lineExitDelayMs ?? 0}ms`,
                      } as CSSProperties
                    }
                  />
                </div>
                <div
                  className={styles.aboutRule}
                  aria-hidden="true"
                  style={
                    {
                      "--meta-line-enter-delay": `${ABOUT_DETAIL_SEQUENCES[2]?.lineEnterDelayMs ?? ABOUT_DETAIL_SEQUENCES[0]?.lineEnterDelayMs ?? 0}ms`,
                      "--meta-line-exit-delay": `${ABOUT_DETAIL_SEQUENCES[2]?.lineExitDelayMs ?? ABOUT_DETAIL_SEQUENCES[0]?.lineExitDelayMs ?? 0}ms`,
                    } as CSSProperties
                  }
                />

                <div className={styles.aboutFooter}>
              <div className={styles.aboutFooterLinks}>
                <a
                  href={contactContent.instagram}
                  className={`link-underline ${styles.aboutFooterLink}`}
                >
                  <RevealLines
                    as="span"
                    text="Instagram"
                    measureLines={false}
                    offset={ABOUT_FOOTER_OFFSET}
                    stepMs={ABOUT_REVEAL_STEP_MS}
                    total={ABOUT_SEQUENCE_TOTAL}
                    visible={overlayContentVisible}
                  />
                </a>
                <a
                  href={contactContent.linkedin}
                  className={`link-underline ${styles.aboutFooterLink}`}
                >
                  <RevealLines
                    as="span"
                    text="LinkedIn"
                    measureLines={false}
                    offset={ABOUT_FOOTER_OFFSET + 1}
                    stepMs={ABOUT_REVEAL_STEP_MS}
                    total={ABOUT_SEQUENCE_TOTAL}
                    visible={overlayContentVisible}
                  />
                </a>
              </div>
              <span className={styles.aboutCopyright}>
                <RevealLines
                  as="span"
                  text={COPYRIGHT_LINE}
                  measureLines={false}
                  offset={ABOUT_FOOTER_OFFSET + 2}
                  stepMs={ABOUT_REVEAL_STEP_MS}
                  total={ABOUT_SEQUENCE_TOTAL}
                  visible={overlayContentVisible}
                />
              </span>
                </div>
              </div>
            </div>
          </div>
        </Overlay>
      ) : null}
      {activeOverlay === "project" && projectOverlay ? (
        <Overlay
          onClose={dismissOverlay}
          title={projectOverlay.title}
          variant="immersive"
          showTitle={false}
          inlineMobileHeader
          visible={overlayVisible}
          contentVisible={overlayContentVisible}
        >
          <ProjectFullInfoOverlay project={projectOverlay} contentVisible={overlayContentVisible} />
        </Overlay>
      ) : null}
      {activeOverlay === "booking" ? (
        <Overlay
          onClose={dismissOverlay}
          title="Book a call"
          variant="immersive"
          showTitle={false}
          inlineMobileHeader
          visible={overlayVisible}
          contentVisible={overlayContentVisible}
        >
          <CalBookingOverlayContent
            calLink={contactContent.calLink}
          />
        </Overlay>
      ) : null}
      {activeOverlay === "contact" ? (
        <Overlay
          onClose={dismissOverlay}
          title="Contact"
          visible={overlayVisible}
          contentVisible={overlayContentVisible}
        >
          <ContactOverlayContent />
        </Overlay>
      ) : null}
    </OverlayContext.Provider>
  );
}
