"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { EASE } from "@/lib/motion";
import { useClientMounted } from "@/lib/useClientMounted";
import styles from "./ExploreCue.module.scss";

const FOLLOW_DURATION = 0.18;
const FOLLOW_EASE = "power3.out";
const EXIT_MS = 420;
const HANDOFF_MS = 80;
/** Pressed and moved this far, it was a drag: no ring. */
const CLICK_MAX_MOVE_PX = 8;

/** The words, in the order they roll in: one further down this list comes from below, one further up from above. */
const LABELS = ["prev", "zoom", "next", "drag", "explore"] as const;

export type ExploreCueLabel = (typeof LABELS)[number];

type ExploreCueLook = {
  label: ExploreCueLabel;
  /** Above the word. The plus turns into the minus. */
  sign: "plus" | "minus" | null;
  /** While the page zooms under the pointer the square goes along: fuller on the way in, tighter on the way out. */
  swell: "in" | "out" | null;
};

const PLAIN_LOOK: ExploreCueLook = { label: "explore", sign: null, swell: null };

export type ExploreCueShowOptions = Partial<ExploreCueLook> & {
  /** Viewport pointer. Overlay follow only — never a host-local point. */
  pointer?: { x: number; y: number };
  /** Keyboard only. Ignored once a pointer has been seen. */
  at?: { x: number; y: number };
};

type ExploreCueApi = {
  /** False while an overlay or the menu keeps the cue away; the host then needs the ordinary cursor. */
  show: (host: HTMLElement, options?: ExploreCueShowOptions) => boolean;
  hide: (host?: HTMLElement) => void;
  /** Where the mouse was last seen, for a host that comes up under it. Null once it has left the window. */
  mouse: () => { x: number; y: number } | null;
};

const ExploreCueContext = createContext<ExploreCueApi | null>(null);

const noopApi: ExploreCueApi = {
  show: () => false,
  hide() {},
  mouse: () => null,
};

export function useExploreCue(): ExploreCueApi {
  return useContext(ExploreCueContext) ?? noopApi;
}

function isFinePointer(pointerType: string) {
  return pointerType === "mouse" || pointerType === "pen";
}

function overlayBlocksCue() {
  const html = document.documentElement;
  return (
    html.classList.contains("is-overlay-open") ||
    html.classList.contains("is-nav-open") ||
    html.classList.contains("is-loading")
  );
}

/** A thin outline answers a click: it leaves the square to zoom in, and closes in on it to zoom out. */
function playRing(ring: HTMLElement | null, inwards: boolean) {
  if (!ring) return;
  ring.getAnimations().forEach((animation) => animation.cancel());
  ring.animate(
    inwards
      ? [
          { transform: "scale(1.6)", opacity: 0 },
          { transform: "scale(1.15)", opacity: 0.7, offset: 0.45 },
          { transform: "scale(0.9)", opacity: 0 },
        ]
      : [
          { transform: "scale(0.85)", opacity: 0.8 },
          { transform: "scale(1.6)", opacity: 0 },
        ],
    { duration: inwards ? 420 : 520, easing: EASE.outSoft },
  );
}

type ExploreCueProviderProps = {
  children: ReactNode;
};

export function ExploreCueProvider({ children }: ExploreCueProviderProps) {
  const frostRef = useRef<HTMLSpanElement | null>(null);
  const blendRef = useRef<HTMLSpanElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const hostRef = useRef<HTMLElement | null>(null);
  const posRef = useRef({ x: 0, y: 0 });
  const hasPointerRef = useRef(false);
  const mouseRef = useRef<{ x: number; y: number } | null>(null);
  const followRef = useRef<{
    xTo: ReturnType<typeof gsap.quickTo>;
    yTo: ReturnType<typeof gsap.quickTo>;
  } | null>(null);
  const exitTimerRef = useRef(0);
  const hideGenRef = useRef(0);
  const activeRef = useRef(false);
  const reduceMotionRef = useRef(false);
  const [active, setActive] = useState(false);
  const [look, setLook] = useState(PLAIN_LOOK);
  const lookRef = useRef(PLAIN_LOOK);
  const [pressed, setPressed] = useState(false);
  /** Where the button went down, what the cue promised there, and whether it is a drag by now. */
  const pressRef = useRef<{ x: number; y: number; inwards: boolean; dragged: boolean } | null>(null);
  const mounted = useClientMounted();
  const pathname = usePathname();

  const layout = useCallback(() => {
    const x = `${posRef.current.x}px`;
    const y = `${posRef.current.y}px`;
    frostRef.current?.style.setProperty("--cue-x", x);
    frostRef.current?.style.setProperty("--cue-y", y);
    blendRef.current?.style.setProperty("--cue-x", x);
    blendRef.current?.style.setProperty("--cue-y", y);
  }, []);

  const followTo = useCallback(
    (clientX: number, clientY: number) => {
      hasPointerRef.current = true;

      if (reduceMotionRef.current || !followRef.current) {
        posRef.current.x = clientX;
        posRef.current.y = clientY;
        layout();
        return;
      }

      followRef.current.xTo(clientX);
      followRef.current.yTo(clientY);
    },
    [layout],
  );

  const seedAt = useCallback(
    (clientX: number, clientY: number) => {
      posRef.current.x = clientX;
      posRef.current.y = clientY;
      layout();
    },
    [layout],
  );

  const show = useCallback(
    (host: HTMLElement, options?: ExploreCueShowOptions) => {
      if (overlayBlocksCue()) {
        return false;
      }

      if (exitTimerRef.current) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = 0;
      }

      hideGenRef.current += 1;
      const gone = hostRef.current === null;
      hostRef.current = host;

      const { label = PLAIN_LOOK.label, sign = null, swell = null } = options ?? {};
      const shown = lookRef.current;
      if (shown.label !== label || shown.sign !== sign || shown.swell !== swell) {
        lookRef.current = { label, sign, swell };
        setLook(lookRef.current);
      }

      if (options?.pointer) {
        // Window capture already follows while active; only seed on first show.
        if (!activeRef.current) {
          const { x, y } = options.pointer;
          if (gone) {
            // Nothing left to see of the last place: grow right here instead of sliding over from there.
            seedAt(x, y);
            followRef.current?.xTo(x, x);
            followRef.current?.yTo(y, y);
            hasPointerRef.current = true;
          } else {
            followTo(x, y);
          }
        }
      } else if (!hasPointerRef.current && options?.at) {
        seedAt(options.at.x, options.at.y);
      }

      if (!activeRef.current) {
        activeRef.current = true;
        setActive(true);
      }
      return true;
    },
    [followTo, seedAt],
  );

  const hideNow = useCallback(() => {
    hideGenRef.current += 1;

    if (exitTimerRef.current) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = 0;
    }

    hostRef.current = null;

    if (!activeRef.current) {
      return;
    }

    activeRef.current = false;
    setActive(false);
  }, []);

  const hide = useCallback((host?: HTMLElement) => {
    if (host && hostRef.current !== host) {
      return;
    }

    if (exitTimerRef.current) {
      return;
    }

    const gen = hideGenRef.current + 1;
    hideGenRef.current = gen;
    exitTimerRef.current = window.setTimeout(() => {
      if (hideGenRef.current !== gen) {
        return;
      }

      activeRef.current = false;
      setActive(false);
      exitTimerRef.current = window.setTimeout(() => {
        if (hideGenRef.current !== gen) {
          return;
        }

        if (!activeRef.current) {
          hostRef.current = null;
        }

        exitTimerRef.current = 0;
      }, EXIT_MS);
    }, HANDOFF_MS);
  }, []);

  const api = useMemo<ExploreCueApi>(
    () => ({
      show,
      hide,
      mouse: () => mouseRef.current,
    }),
    [hide, show],
  );

  useLayoutEffect(() => {
    const pos = posRef.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    const createFollow = () => {
      reduceMotionRef.current = reduce.matches;
      gsap.killTweensOf(pos);
      const duration = reduce.matches ? 0 : FOLLOW_DURATION;
      const ease = reduce.matches ? "none" : FOLLOW_EASE;
      followRef.current = {
        xTo: gsap.quickTo(pos, "x", {
          duration,
          ease,
          overwrite: true,
          onUpdate: layout,
        }),
        yTo: gsap.quickTo(pos, "y", {
          duration,
          ease,
          overwrite: true,
          onUpdate: layout,
        }),
      };
    };

    createFollow();
    reduce.addEventListener("change", createFollow);

    return () => {
      reduce.removeEventListener("change", createFollow);
      gsap.killTweensOf(pos);
      followRef.current = null;
    };
  }, [layout]);

  useLayoutEffect(() => {
    const frame = window.requestAnimationFrame(hideNow);
    return () => window.cancelAnimationFrame(frame);
  }, [hideNow, pathname]);

  useLayoutEffect(() => {
    const html = document.documentElement;
    const observer = new MutationObserver(() => {
      if (overlayBlocksCue() && activeRef.current) {
        hideNow();
      }
    });

    observer.observe(html, { attributes: true, attributeFilter: ["class"] });

    return () => {
      observer.disconnect();
    };
  }, [hideNow]);

  useLayoutEffect(() => {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

    const release = () => {
      pressRef.current = null;
      setPressed(false);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!activeRef.current || event.button !== 0 || !isFinePointer(event.pointerType)) {
        return;
      }

      pressRef.current = { x: event.clientX, y: event.clientY, inwards: lookRef.current.sign === "minus", dragged: false };
      setPressed(true);
    };

    const onPointerUp = () => {
      const press = pressRef.current;
      if (!press) {
        return;
      }

      release();
      if (activeRef.current && !press.dragged && !reduceMotionRef.current) {
        playRing(ringRef.current, press.inwards);
      }
    };

    const onLeave = () => {
      mouseRef.current = null;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!isFinePointer(event.pointerType)) {
        onLeave();
        return;
      }

      mouseRef.current = { x: event.clientX, y: event.clientY };

      const press = pressRef.current;
      if (press && !(event.buttons & 1)) {
        // Let go outside the window, where nobody said so.
        release();
      } else if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > CLICK_MAX_MOVE_PX) {
        // For good, even if it ends where it began.
        press.dragged = true;
      }

      if (overlayBlocksCue()) {
        if (activeRef.current) {
          hideNow();
        }
        return;
      }

      if (!activeRef.current) {
        return;
      }

      followTo(event.clientX, event.clientY);
    };

    const attach = () => {
      window.addEventListener("pointermove", onPointerMove, { passive: true, capture: true });
      window.addEventListener("pointerdown", onPointerDown, { passive: true, capture: true });
      window.addEventListener("pointerup", onPointerUp, { passive: true, capture: true });
      window.addEventListener("pointercancel", release, { capture: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    };

    const detach = () => {
      window.removeEventListener("pointermove", onPointerMove, { capture: true });
      window.removeEventListener("pointerdown", onPointerDown, { capture: true });
      window.removeEventListener("pointerup", onPointerUp, { capture: true });
      window.removeEventListener("pointercancel", release, { capture: true });
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };

    if (finePointer.matches) {
      attach();
    }

    const onFinePointerChange = () => {
      detach();
      if (finePointer.matches) {
        attach();
      }
    };

    finePointer.addEventListener("change", onFinePointerChange);

    return () => {
      finePointer.removeEventListener("change", onFinePointerChange);
      detach();
    };
  }, [followTo, hideNow]);

  useLayoutEffect(() => {
    const pos = posRef.current;
    return () => {
      gsap.killTweensOf(pos);
      if (exitTimerRef.current) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  const squeeze = pressed ? "press" : (look.swell ?? undefined);
  const place = LABELS.indexOf(look.label);

  const overlay = (
    <>
      <span
        ref={frostRef}
        className={styles.frost}
        data-explore-cue="true"
        data-active={active ? "true" : "false"}
        data-squeeze={squeeze}
        aria-hidden="true"
      />
      <span
        ref={blendRef}
        className={styles.blend}
        data-explore-cue-label="true"
        data-active={active ? "true" : "false"}
        data-squeeze={squeeze}
        aria-hidden="true"
      >
        <span ref={ringRef} className={styles.ring} />
        <span className={styles.label} data-sign={look.sign ?? undefined}>
          <span className={styles.sign}>
            <span className={styles.signBar} />
            <span className={styles.signBar} />
          </span>
          <span className={styles.labelClip}>
            {LABELS.map((label, index) => (
              <span
                key={label}
                className={styles.labelText}
                data-place={index === place ? "here" : index < place ? "above" : "below"}
              >
                {label}
              </span>
            ))}
          </span>
        </span>
      </span>
    </>
  );

  return (
    <ExploreCueContext.Provider value={api}>
      {children}
      {mounted ? createPortal(overlay, document.body) : null}
    </ExploreCueContext.Provider>
  );
}
