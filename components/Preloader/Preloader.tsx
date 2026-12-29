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

/** Time constant of the counter's easing: same pace on 60 and 120 Hz displays. */
const PROGRESS_SMOOTHING_MS = 90;
const COMPLETION_COUNTUP_MS = 420;
/** The walker has already been walking through the reveal, so 100% only needs a short beat. */
const HOLD_AT_100_MS = 200;
const REDUCED_MOTION_COUNTUP_MS = 160;
const REDUCED_MOTION_HOLD_MS = 160;
const EXIT_TIMEOUT_MS = 1200;
/** The walker leaves the way it came: glyph by glyph, still walking (the exit runs at 0.72× of this). */
const DISSOLVE_DURATION_MS = 780;
/* Hand off to the page's reveals this far into the dissolve — about half the glyphs gone — so the intro
   plays out of it instead of starting after it. Scroll and deep-link positioning still wait for
   `is-loading` to clear. */
const REVEAL_HANDOFF_MS = 260;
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
  /** Set while the walker dissolves; called once its last glyph is gone. */
  const onDissolvedRef = useRef<(() => void) | null>(null);

  const [frameFolder, setFrameFolder] = useState(getInitialFrameFolder);
  const [isAsciiReady, setIsAsciiReady] = useState(false);
  const [isDissolving, setIsDissolving] = useState(false);
  const { actualProgressRef, isCompleteRef } = usePreloaderAssets();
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

    if (progress <= 0) {
      onDissolvedRef.current?.();
    }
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
    let lastFrameAt: number | null = null;

    const setProgressText = (value: number, allowComplete = false) => {
      const clamped = Math.max(0, Math.min(1, value));
      const percent = allowComplete
        ? Math.round(clamped * 100)
        : Math.min(99, Math.round(clamped * 100));
      progressNode.textContent = `${percent}%`;
      progressNode.dataset.progress = String(percent);
      overlayNode.dataset.preloaderComplete = percent >= 100 ? "true" : "false";
    };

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

      html.classList.add("is-preloader-exiting");
      handoffTimer = window.setTimeout(() => {
        html.classList.add(PRELOADER_HANDOFF_CLASS);
      }, REVEAL_HANDOFF_MS);
      const cleanup = () => {
        if (didFinalize) {
          return;
        }

        didFinalize = true;
        onDissolvedRef.current = null;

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

      if (prefersReducedMotion) {
        overlayNode.classList.add(styles.reducedMotionExit);
        overlayNode.addEventListener("transitionend", onTransitionEnd, {
          once: true,
        });
      } else {
        overlayNode.classList.add(styles.dissolving);
        onDissolvedRef.current = cleanup;
        setIsDissolving(true);
      }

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

      const frameMs = lastFrameAt === null ? 0 : now - lastFrameAt;
      lastFrameAt = now;
      const revealCap = prefersReducedMotion ? 1 : asciiRevealProgressRef.current;

      if (!isCompleteRef.current) {
        completionStartedAt = null;
        heldAtCompleteSince = null;
        const target = Math.min(actualProgressRef.current, revealCap);
        displayedProgress += Math.max(0, target - displayedProgress) * (1 - Math.exp(-frameMs / PROGRESS_SMOOTHING_MS));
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
          (replayAnchor == null || now - replayAnchor < ASCII_LOOP_MS);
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
  }, [actualProgressRef, isCompleteRef, onDone, replay]);

  return (
    <div
      ref={overlayRef}
      className={styles.overlay}
      data-preloader-overlay="true"
      aria-label="Loading portfolio"
    >
      <ASCIIAnimation
        className={styles.track}
        preClassName={styles.walker}
        frameFolder={frameFolder}
        quality="high"
        frameCount={ASCII_FRAME_COUNT}
        fps={ASCII_FPS}
        lazy={false}
        bundled
        fitType
        scale={ASCII_SCALE}
        onReady={handleAsciiReady}
        visible={isAsciiReady && !isDissolving}
        randomVisibilityReveal
        randomVisibilityDurationMs={isDissolving ? DISSOLVE_DURATION_MS : ASCII_VISIBILITY_REVEAL_DURATION_MS}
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
