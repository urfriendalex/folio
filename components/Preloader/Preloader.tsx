"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import ASCIIAnimation, { ASCII_VISIBILITY_REVEAL_DURATION_MS } from "./ascii";
import { runGpuWarmup } from "@/lib/gpuWarmup";
import { PRELOADER_HANDOFF_CLASS } from "@/lib/preloaderComplete";
import { getFrameFolderForTheme, getInitialFrameFolder } from "./frameFolder";
import styles from "./preloader.module.scss";
import { usePreloaderAssets } from "./usePreloaderAssets";

type PreloaderProps = {
  onDone: () => void;
  /** Play the walker through once before the overlay can close. */
  replay?: boolean;
};

const PROGRESS_SMOOTHING = 0.08;
const COMPLETION_COUNTUP_MS = 420;
/** The walker has already been walking through the reveal, so 100% only needs a short beat. */
const HOLD_AT_100_MS = 360;
const REDUCED_MOTION_COUNTUP_MS = 160;
const REDUCED_MOTION_HOLD_MS = 160;
const EXIT_TIMEOUT_MS = 1200;
/* The overlay dissolves over 640ms on a front-loaded ease-out. Hand off to the page's reveals this far
   in — overlay mostly gone, still blurring away — so the intro plays out of the dissolve instead of
   starting after it. Scroll and deep-link positioning still wait for `is-loading` to clear. */
const REVEAL_HANDOFF_MS = 180;
const ENTER_DURATION_MS = 320;
const ASCII_SCALE = 1;
const ASCII_FRAME_COUNT = 37;
const ASCII_FPS = 20;
const ASCII_LOOP_MS = (ASCII_FRAME_COUNT / ASCII_FPS) * 1000;

export function Preloader({ onDone, replay = false }: PreloaderProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLSpanElement | null>(null);
  const asciiReadyAtRef = useRef<number | null>(null);
  const asciiRevealCompleteRef = useRef(false);
  /** Counter never runs ahead of the glyph reveal, so fast loads still show the walker assembling. */
  const asciiRevealProgressRef = useRef(0);
  const stopGpuWarmupRef = useRef<(() => void) | null>(null);

  const [frameFolder, setFrameFolder] = useState(getInitialFrameFolder);
  const [isAsciiReady, setIsAsciiReady] = useState(false);
  const [hasStartedAssetLoading, setHasStartedAssetLoading] = useState(false);
  const { actualProgressRef, isCompleteRef } = usePreloaderAssets(hasStartedAssetLoading);
  const handleAsciiReady = useCallback(() => {
    if (asciiReadyAtRef.current == null) {
      asciiReadyAtRef.current = performance.now();
    }

    setIsAsciiReady(true);
  }, []);
  const handleAsciiRevealComplete = useCallback(() => {
    asciiRevealCompleteRef.current = true;
    asciiRevealProgressRef.current = 1;
  }, []);
  const handleAsciiRevealProgress = useCallback((progress: number) => {
    asciiRevealProgressRef.current = progress;
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const syncThemeFolder = () => {
      setFrameFolder(getFrameFolderForTheme(html.getAttribute("data-theme")));
    };

    syncThemeFolder();

    const observer = new MutationObserver(syncThemeFolder);
    observer.observe(html, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    /* Compile the page's GPU effects while the overlay still covers everything (first visit only). */
    if (document.documentElement.getAttribute("data-preloader") !== "run") {
      return undefined;
    }

    const stop = runGpuWarmup();
    stopGpuWarmupRef.current = stop;

    return stop;
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const shouldRun = html.getAttribute("data-preloader") === "run";

    if (!shouldRun || !isAsciiReady || hasStartedAssetLoading) {
      return;
    }

    const startTimer = window.setTimeout(() => {
      setHasStartedAssetLoading(true);
    }, ENTER_DURATION_MS);

    return () => {
      window.clearTimeout(startTimer);
    };
  }, [isAsciiReady, hasStartedAssetLoading]);

  useLayoutEffect(() => {
    const overlayNode = overlayRef.current;
    const progressNode = progressRef.current;

    if (!overlayNode || !progressNode) {
      return;
    }

    const html = document.documentElement;
    const shouldRun = html.getAttribute("data-preloader") === "run";

    if (!shouldRun) {
      onDone();
      return;
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const prefersReducedMotion = motionQuery.matches;

    let rafId: number | null = null;
    let exitFallbackTimer: number | null = null;
    let handoffTimer: number | null = null;
    let isExiting = false;
    let didFinalize = false;
    let displayedProgress = 0;
    let completionFrom = 0;
    let completionStartedAt: number | null = null;
    let heldAtCompleteSince: number | null = null;

    const setProgressText = (value: number, allowComplete = false) => {
      const clamped = Math.max(0, Math.min(1, value));
      const percent = allowComplete
        ? Math.round(clamped * 100)
        : Math.min(99, Math.round(clamped * 100));
      progressNode.textContent = `${percent}%`;
      progressNode.dataset.progress = String(percent);
      overlayNode.dataset.preloaderComplete = percent >= 100 ? "true" : "false";
    };

    if (!hasStartedAssetLoading) {
      html.classList.add("is-loading");
      html.classList.remove("is-preloader-exiting");
      setProgressText(0);
      return;
    }

    const beginPreloaderExit = () => {
      if (isExiting) {
        return;
      }

      isExiting = true;
      /* The overlay is about to stop covering the warm-up samples (reduced motion exits early). */
      stopGpuWarmupRef.current?.();

      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }

      displayedProgress = 1;
      setProgressText(1, true);

      overlayNode.classList.add(styles.isLoaded);
      html.classList.add("is-preloader-exiting");
      handoffTimer = window.setTimeout(() => {
        html.classList.add(PRELOADER_HANDOFF_CLASS);
      }, REVEAL_HANDOFF_MS);
      if (prefersReducedMotion) {
        overlayNode.classList.add(styles.reducedMotionExit);
      }

      const cleanup = () => {
        if (didFinalize) {
          return;
        }

        didFinalize = true;

        if (exitFallbackTimer !== null) {
          window.clearTimeout(exitFallbackTimer);
          exitFallbackTimer = null;
        }

        if (handoffTimer !== null) {
          window.clearTimeout(handoffTimer);
          handoffTimer = null;
        }

        html.classList.remove("is-loading");
        html.classList.remove("is-preloader-exiting");
        html.classList.remove(PRELOADER_HANDOFF_CLASS);
        html.setAttribute("data-preloader", "skip");
        html.setAttribute("data-preloader-ascii-revealed", "true");

        try {
          sessionStorage.setItem("preloaded", "true");
        } catch {
          // ignore storage write failures
        }

        onDone();
      };

      const onTransitionEnd = (event: TransitionEvent) => {
        if (event.target !== overlayNode) {
          return;
        }

        cleanup();
      };

      overlayNode.addEventListener("transitionend", onTransitionEnd, {
        once: true,
      });

      exitFallbackTimer = window.setTimeout(() => {
        cleanup();
      }, EXIT_TIMEOUT_MS);
    };

    const finishPreloader = () => {
      if (isExiting) {
        return;
      }

      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }

      displayedProgress = 1;
      setProgressText(1, true);
      beginPreloaderExit();
    };

    const easeOutCubic = (value: number) => 1 - (1 - value) ** 3;

    const completionDurationMs = () => {
      if (prefersReducedMotion) {
        return REDUCED_MOTION_COUNTUP_MS;
      }

      const remaining = Math.max(0, 1 - completionFrom);
      return Math.max(240, Math.round(COMPLETION_COUNTUP_MS * (0.35 + remaining * 0.65)));
    };

    const holdDurationMs = prefersReducedMotion ? REDUCED_MOTION_HOLD_MS : HOLD_AT_100_MS;

    const animate = (now: number) => {
      if (isExiting) {
        return;
      }

      const revealCap = prefersReducedMotion ? 1 : asciiRevealProgressRef.current;

      if (!isCompleteRef.current) {
        completionStartedAt = null;
        heldAtCompleteSince = null;
        const target = Math.min(actualProgressRef.current, revealCap);
        displayedProgress += (target - displayedProgress) * PROGRESS_SMOOTHING;
        setProgressText(displayedProgress, false);
        rafId = window.requestAnimationFrame(animate);
        return;
      }

      if (completionStartedAt === null) {
        completionStartedAt = now;
        completionFrom = displayedProgress;
      }

      const countupMs = completionDurationMs();
      const t = countupMs === 0 ? 1 : Math.min(1, (now - completionStartedAt) / countupMs);
      const countup = completionFrom + (1 - completionFrom) * easeOutCubic(t);
      displayedProgress = Math.max(displayedProgress, Math.min(countup, revealCap));

      if (t >= 1 && revealCap >= 1) {
        displayedProgress = 1;
        setProgressText(1, true);

        if (heldAtCompleteSince === null) {
          heldAtCompleteSince = now;
        }

        const replayAnchor = asciiReadyAtRef.current;
        const replayStillPlaying =
          replay &&
          !prefersReducedMotion &&
          (replayAnchor == null || now - replayAnchor < ASCII_LOOP_MS + ENTER_DURATION_MS);
        const asciiRevealStillPlaying =
          !prefersReducedMotion && !asciiRevealCompleteRef.current;

        if (
          now - heldAtCompleteSince >= holdDurationMs &&
          !replayStillPlaying &&
          !asciiRevealStillPlaying
        ) {
          finishPreloader();
          return;
        }
      } else {
        setProgressText(displayedProgress, true);
      }

      rafId = window.requestAnimationFrame(animate);
    };

    html.classList.add("is-loading");
    html.classList.remove("is-preloader-exiting");

    setProgressText(0);
    rafId = window.requestAnimationFrame(animate);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }

      if (exitFallbackTimer !== null) {
        window.clearTimeout(exitFallbackTimer);
      }

      if (handoffTimer !== null) {
        window.clearTimeout(handoffTimer);
      }

      html.classList.remove("is-preloader-exiting");
      html.classList.remove(PRELOADER_HANDOFF_CLASS);
    };
  }, [actualProgressRef, hasStartedAssetLoading, isCompleteRef, onDone, replay]);

  return (
    <div
      ref={overlayRef}
      className={styles.overlay}
      data-preloader-overlay="true"
      aria-label="Loading portfolio"
    >
      <ASCIIAnimation
        className={`${styles.track} ${isAsciiReady ? styles.trackEntered : ""}`.trim()}
        preClassName={styles.walker}
        frameFolder={frameFolder}
        quality="high"
        frameCount={ASCII_FRAME_COUNT}
        fps={ASCII_FPS}
        lazy={false}
        scale={ASCII_SCALE}
        onReady={handleAsciiReady}
        visible={isAsciiReady}
        randomVisibilityReveal
        randomVisibilityDurationMs={ASCII_VISIBILITY_REVEAL_DURATION_MS}
        onVisibilityRevealComplete={handleAsciiRevealComplete}
        onVisibilityProgress={handleAsciiRevealProgress}
        ariaLabel="ASCII walking animation"
      />
      <div
        className={`${styles.progress} ${styles.progressVisible}`}
        role="status"
        aria-live="polite"
        aria-label="Loading progress"
      >
        <span ref={progressRef} className={styles.progressValue} data-progress="0">
          0%
        </span>
      </div>
    </div>
  );
}
