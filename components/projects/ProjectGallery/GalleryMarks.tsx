"use client";

import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import type { ProjectMediaSlot } from "@/content/projects/types";
import { galleryAsset, galleryStillSrc, previewImageUrl } from "@/lib/gallery/media";
import { clamp, snapSpring, spring, stepSpring } from "@/lib/gallery/physics";
import type { GalleryStage } from "@/lib/gallery/stage";
import { dissolveTone, prepareDissolve } from "@/lib/mediaDissolve";
import styles from "./GalleryMarks.module.scss";

/** The box a preview fits in, in CSS px. */
const PREVIEW_WIDTH = 192;
const PREVIEW_HEIGHT = 160;
/** The previews are put on the page this long after an item was opened: ahead of the pointer, clear of the opening. */
const PRELOAD_DELAY_MS = 700;

/**
 * The swell. Every line is drawn at full length and scaled down, so none of it touches layout. Lengths
 * are shares of the full line, widths are counted in marks.
 */
const REST_LENGTH = 0.2;
const REST_OPACITY = 0.4;
/** Around the open item: a small swell that shows where you are and travels with the picture. */
const HERE_LENGTH = 0.32;
const HERE_WIDTH = 0.95;
/** Around the pointer: a wide one that sits right at it. */
const POINT_WIDTH = 2.1;
/** Spring speeds: swelling and sinking, and making up for a jump (the keyboard, or coming back in elsewhere). */
const SWELL_OMEGA = 26;
const CATCH_UP_OMEGA = 30;

type GalleryMarksProps = {
  media: readonly ProjectMediaSlot[];
  labels: readonly string[];
  current: number | null;
  zoomed: boolean;
  reducedMotion: boolean;
  stageRef: RefObject<GalleryStage | null>;
  onPick: (index: number) => void;
};

function bump(distance: number, width: number) {
  return Math.exp(-(distance * distance) / (2 * width * width));
}

function showPreview(previews: HTMLElement | null, index: number | null) {
  previews?.querySelectorAll<HTMLElement>("[data-preview]").forEach((preview) => {
    preview.toggleAttribute("data-shown", index !== null && preview.dataset.preview === String(index));
  });
}

/**
 * One mark per item beside an opened one, for jumping further than the next. The lines swell around the
 * pointer and a preview moves along with it. For a mouse only: the styles leave the column out on touch
 * screens and small windows.
 *
 * React renders the marks and the previews. Which preview shows and where everything is gets written
 * straight to the elements: it changes with every movement of the pointer, and must not lag behind it.
 */
export function GalleryMarks({ media, labels, current, zoomed, reducedMotion, stageRef, onPick }: GalleryMarksProps) {
  const navRef = useRef<HTMLElement | null>(null);
  const glassRef = useRef<HTMLSpanElement | null>(null);
  const columnRef = useRef<HTMLDivElement | null>(null);
  const previewsRef = useRef<HTMLDivElement | null>(null);
  /** Where the pointer (or the keyboard focus) is, in marks, and whether it is there at all. */
  const pointRef = useRef({ at: 0, on: false });
  /** How far the swell still is from there; zero while a pointer moves along the column. */
  const driftRef = useRef(spring());
  const swellRef = useRef(spring());
  const peekRef = useRef<number | null>(null);
  const boxRef = useRef({ top: 0, height: 1, room: 0, line: 0 });
  const measureRef = useRef<() => void>(() => {});
  const wakeRef = useRef<() => void>(() => {});
  const [loadPreviews, setLoadPreviews] = useState(false);

  const visible = current !== null;
  const count = media.length;

  useEffect(() => {
    const nav = navRef.current;
    const glass = glassRef.current;
    const column = columnRef.current;
    const previews = previewsRef.current;
    const stage = stageRef.current;
    if (!nav || !glass || !column || !previews || !stage) return undefined;
    const lines = Array.from(column.querySelectorAll<HTMLElement>("[data-line]"));
    const drift = driftRef.current;
    const swell = swellRef.current;
    let frame = 0;
    let last = 0;

    const paint = () => {
      const page = stage.pagePosition;
      const at = pointRef.current.at + drift.x;
      lines.forEach((line, index) => {
        const here = HERE_LENGTH * bump(index - page, HERE_WIDTH);
        const near = swell.x * bump(index - at, POINT_WIDTH);
        const size = 1 - (1 - here) * (1 - near);
        line.style.transform = `scaleX(${(REST_LENGTH + (1 - REST_LENGTH) * size).toFixed(4)})`;
        line.style.opacity = (REST_OPACITY + (1 - REST_OPACITY) * Math.min(1, size / HERE_LENGTH)).toFixed(3);
      });

      /* The preview stays level with the pointer, but clear of the header and the controls. */
      const { height, room, line } = boxRef.current;
      const level = ((at + 0.5) / Math.max(1, lines.length) - 0.5) * height;
      previews.style.transform = `translate3d(0, ${clamp(level, -room, room).toFixed(2)}px, 0)`;
      /* The strip behind the marks of a zoomed picture comes out as far as they do. */
      glass.style.transform = `translate3d(${(((1 - swell.x) * line) / 2).toFixed(2)}px, -50%, 0)`;
    };
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const goal = pointRef.current.on ? 1 : 0;
      let busy = false;
      if (reducedMotion) {
        snapSpring(drift, 0);
        snapSpring(swell, goal);
      } else {
        const catching = stepSpring(drift, 0, CATCH_UP_OMEGA, dt);
        busy = stepSpring(swell, goal, SWELL_OMEGA, dt) || catching;
      }
      paint();
      frame = busy ? requestAnimationFrame(step) : 0;
      if (!busy) last = 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(step);
    };
    /* Read once, not while drawing: asking for a size makes the browser work out the page's styles first. */
    const measure = () => {
      const { top, height } = column.getBoundingClientRect();
      boxRef.current = {
        top,
        height: Math.max(1, height),
        room: Math.max(0, nav.offsetHeight / 2 - PREVIEW_HEIGHT / 2),
        line: lines[0]?.offsetWidth ?? 0,
      };
      wake();
    };
    measureRef.current = measure;
    wakeRef.current = wake;
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    observer.observe(column);
    /* Drawn along with the picture, in the same frame, so the two move as one. */
    const detach = stage.onPage(paint);
    return () => {
      measureRef.current = () => {};
      wakeRef.current = () => {};
      detach();
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [count, reducedMotion, stageRef]);

  const peekAt = (index: number | null) => {
    if (peekRef.current === index) return;
    peekRef.current = index;
    showPreview(previewsRef.current, index);
  };

  /* Once another item is open, the preview has done its job. */
  useEffect(() => {
    peekRef.current = null;
    showPreview(previewsRef.current, null);
  }, [current]);

  /* The pointer can be there before the previews are. */
  useEffect(() => {
    if (loadPreviews) showPreview(previewsRef.current, peekRef.current);
  }, [loadPreviews]);

  useEffect(() => {
    if (loadPreviews) media.forEach((item) => void prepareDissolve(galleryAsset(item, false).tone));
  }, [loadPreviews, media]);

  useEffect(() => {
    if (!visible || loadPreviews) return undefined;
    const timer = window.setTimeout(() => {
      /* Left out by the styles on touch screens: nobody points at them there. */
      if (navRef.current?.offsetWidth) setLoadPreviews(true);
    }, PRELOAD_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [visible, loadPreviews]);

  /** `along`: the pointer moved here from its last place, so the swell goes with it; else it has to catch up. */
  const pointAt = (place: number, along: boolean) => {
    const at = clamp(place, 0, count - 1);
    if (!along) {
      /* Coming in, the swell grows where the pointer is rather than running there from elsewhere. */
      const shownAt = pointRef.current.at + driftRef.current.x;
      snapSpring(driftRef.current, swellRef.current.x < 0.02 ? 0 : shownAt - at);
    }
    pointRef.current = { at, on: true };
    wakeRef.current();
    const index = Math.round(at);
    /* The open item needs no preview of its own; passing over it must not make the preview blink. */
    if (index !== current || peekRef.current !== null) peekAt(index);
  };
  const leave = () => {
    pointRef.current = { ...pointRef.current, on: false };
    wakeRef.current();
    peekAt(null);
  };
  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const { top, height } = boxRef.current;
    pointAt(((event.clientY - top) / height) * count - 0.5, pointRef.current.on);
  };

  return (
    <nav
      ref={navRef}
      className={styles.marks}
      data-visible={visible ? "true" : undefined}
      data-zoomed={zoomed ? "true" : undefined}
      aria-label="Jump to media"
      onBlur={leave}
    >
      <span ref={glassRef} className={styles.glass} style={{ "--marks": count } as CSSProperties} aria-hidden="true" />
      <div
        ref={columnRef}
        className={styles.column}
        onPointerEnter={() => {
          measureRef.current();
          if (visible) setLoadPreviews(true);
        }}
        onPointerMove={visible ? handlePointerMove : undefined}
        onPointerLeave={leave}
      >
        {media.map((item, index) => (
          <button
            key={`${item.desktop.src}-${index}`}
            type="button"
            className={styles.mark}
            aria-label={`View ${labels[index]}`}
            aria-current={index === current ? "true" : undefined}
            tabIndex={visible ? 0 : -1}
            onFocus={(event) => {
              if (!event.currentTarget.matches(":focus-visible")) return;
              setLoadPreviews(true);
              pointAt(index, false);
            }}
            onClick={() => {
              peekAt(null);
              onPick(index);
            }}
          >
            <span className={styles.line} data-line aria-hidden="true" />
          </button>
        ))}
      </div>
      <div ref={previewsRef} className={styles.previews} aria-hidden="true">
        {loadPreviews && media.map((item, index) => {
          const asset = galleryAsset(item, false);
          const src = galleryStillSrc(item, asset);
          if (!src) return null;
          const scale = Math.min(PREVIEW_WIDTH / asset.width, PREVIEW_HEIGHT / asset.height);
          return (
            <span
              key={`${asset.src}-${index}`}
              className={styles.preview}
              data-preview={index}
              style={
                {
                  width: asset.width * scale,
                  height: asset.height * scale,
                  backgroundImage: asset.tone ? `url("${asset.tone}")` : undefined,
                } as CSSProperties
              }
            >
              <Image
                src={previewImageUrl(src, false)}
                alt=""
                unoptimized
                width={Math.round(asset.width * scale)}
                height={Math.round(asset.height * scale)}
                loading="eager"
                draggable={false}
                onLoad={(event) => {
                  const preview = event.currentTarget.parentElement;
                  if (preview?.hasAttribute("data-shown") && asset.tone) dissolveTone(preview, asset.tone, styles.dissolve);
                }}
              />
            </span>
          );
        })}
      </div>
    </nav>
  );
}
