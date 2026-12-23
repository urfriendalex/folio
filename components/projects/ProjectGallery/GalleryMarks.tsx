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
import { galleryAsset, galleryStillSrc } from "@/lib/gallery/media";
import { clamp, snapSpring, spring, stepSpring } from "@/lib/gallery/physics";
import type { GalleryStage } from "@/lib/gallery/stage";
import styles from "./GalleryMarks.module.scss";

/** The box a preview fits in, in CSS px. */
const PREVIEW_WIDTH = 192;
const PREVIEW_HEIGHT = 160;
/** Previews this close to the pointed one load along with it, so running down the column shows no gaps. */
const PRELOAD_REACH = 2;

/**
 * The swell. Every line is drawn at full length and scaled down, so none of it touches layout. Lengths
 * are shares of the full line, widths are counted in marks.
 */
const REST_LENGTH = 0.2;
const REST_OPACITY = 0.4;
/** Around the open item: a small swell that shows where you are and travels with the picture. */
const HERE_LENGTH = 0.32;
const HERE_WIDTH = 0.95;
/** Around the pointer: a wide one that follows it. */
const POINT_WIDTH = 2.1;
/** Spring speeds: the swell keeps up with the hand, the preview glides after it. */
const FOLLOW_OMEGA = 38;
const GLIDE_OMEGA = 18;
const SWELL_OMEGA = 15;

type GalleryMarksProps = {
  media: readonly ProjectMediaSlot[];
  labels: readonly string[];
  current: number | null;
  zoomed: boolean;
  reducedMotion: boolean;
  stageRef: RefObject<GalleryStage | null>;
  onPick: (index: number) => void;
};

/** `at`: the item that was open then. Once another one is, the preview has done its job. */
type Peek = { index: number; at: number | null; shown: boolean };

function bump(distance: number, width: number) {
  return Math.exp(-(distance * distance) / (2 * width * width));
}

/**
 * One mark per item beside an opened one, for jumping further than the next. The lines swell around the
 * pointer and a preview glides along with it. For a mouse only: the styles leave the column out on touch
 * screens and small windows.
 *
 * React renders the marks and picks the preview; where everything is, frame by frame, is written straight
 * to the elements.
 */
export function GalleryMarks({ media, labels, current, zoomed, reducedMotion, stageRef, onPick }: GalleryMarksProps) {
  const navRef = useRef<HTMLElement | null>(null);
  const glassRef = useRef<HTMLSpanElement | null>(null);
  const columnRef = useRef<HTMLDivElement | null>(null);
  const previewsRef = useRef<HTMLDivElement | null>(null);
  /** Where the pointer (or the keyboard focus) is, in marks, and whether it is there at all. */
  const pointRef = useRef({ at: 0, on: false });
  const wakeRef = useRef<() => void>(() => {});
  const [peek, setPeek] = useState<Peek | null>(null);

  const visible = current !== null;
  const peeking = visible && peek !== null && peek.shown && peek.at === current;

  const count = media.length;
  useEffect(() => {
    const nav = navRef.current;
    const glass = glassRef.current;
    const column = columnRef.current;
    const previews = previewsRef.current;
    const stage = stageRef.current;
    if (!nav || !glass || !column || !previews || !stage) return undefined;
    const lines = Array.from(column.querySelectorAll<HTMLElement>("[data-line]"));
    const follow = spring();
    const glide = spring();
    const swell = spring();
    let frame = 0;
    let last = 0;
    let drawnPage = -1;

    const draw = (now: number) => {
      frame = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const point = pointRef.current;
      const page = stage.pagePosition;

      /* Coming in, the swell grows where the pointer is rather than running there from elsewhere. */
      if (swell.x < 0.02 && point.on) {
        snapSpring(follow, point.at);
        snapSpring(glide, point.at);
      }
      let busy = page !== drawnPage;
      drawnPage = page;
      if (reducedMotion) {
        snapSpring(follow, point.at);
        snapSpring(glide, point.at);
        snapSpring(swell, point.on ? 1 : 0);
      } else {
        if (stepSpring(follow, point.at, FOLLOW_OMEGA, dt)) busy = true;
        if (stepSpring(glide, point.at, GLIDE_OMEGA, dt)) busy = true;
        if (stepSpring(swell, point.on ? 1 : 0, SWELL_OMEGA, dt)) busy = true;
      }

      lines.forEach((line, index) => {
        const here = HERE_LENGTH * bump(index - page, HERE_WIDTH);
        const near = swell.x * bump(index - follow.x, POINT_WIDTH);
        const size = 1 - (1 - here) * (1 - near);
        line.style.transform = `scaleX(${(REST_LENGTH + (1 - REST_LENGTH) * size).toFixed(4)})`;
        line.style.opacity = (REST_OPACITY + (1 - REST_OPACITY) * Math.min(1, size / HERE_LENGTH)).toFixed(3);
      });

      /* The preview stays level with the pointer, but clear of the header and the controls. */
      const pitch = column.offsetHeight / Math.max(1, lines.length);
      const room = Math.max(0, nav.offsetHeight / 2 - PREVIEW_HEIGHT / 2);
      const level = (glide.x + 0.5) * pitch - column.offsetHeight / 2;
      previews.style.transform = `translate3d(0, ${clamp(level, -room, room).toFixed(2)}px, 0)`;
      /* The strip behind the marks of a zoomed picture comes out as far as they do. */
      const retreat = ((1 - swell.x) * (lines[0]?.offsetWidth ?? 0)) / 2;
      glass.style.transform = `translate3d(${retreat.toFixed(2)}px, -50%, 0)`;

      if (busy) frame = requestAnimationFrame(draw);
      else last = 0;
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    wakeRef.current = wake;
    wake();
    const detach = stage.onPage(wake);
    window.addEventListener("resize", wake, { passive: true });
    return () => {
      wakeRef.current = () => {};
      detach();
      window.removeEventListener("resize", wake);
      cancelAnimationFrame(frame);
    };
  }, [count, reducedMotion, stageRef]);

  const point = (at: number) => {
    pointRef.current = { at: clamp(at, 0, count - 1), on: true };
    wakeRef.current();
    const index = clamp(Math.round(at), 0, count - 1);
    /* The open item needs no preview of its own; passing over it must not make the preview blink. */
    const shown = index !== current || peeking;
    if (peek && peek.index === index && peek.at === current && (peek.shown || !shown)) return;
    setPeek({ index, at: current, shown });
  };
  const leave = () => {
    pointRef.current = { ...pointRef.current, on: false };
    wakeRef.current();
    setPeek((last) => last && { ...last, shown: false });
  };
  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const box = columnRef.current?.getBoundingClientRect();
    if (!box || !box.height) return;
    point(((event.clientY - box.top) / box.height) * count - 0.5);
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
              if (event.currentTarget.matches(":focus-visible")) point(index);
            }}
            onClick={() => {
              setPeek((last) => last && { ...last, shown: false });
              onPick(index);
            }}
          >
            <span className={styles.line} data-line aria-hidden="true" />
          </button>
        ))}
      </div>
      <div ref={previewsRef} className={styles.previews} aria-hidden="true">
        {media.map((item, index) => {
          if (peek === null || Math.abs(peek.index - index) > PRELOAD_REACH) return null;
          const asset = galleryAsset(item, false);
          const src = galleryStillSrc(item, asset);
          if (!src) return null;
          const scale = Math.min(PREVIEW_WIDTH / asset.width, PREVIEW_HEIGHT / asset.height);
          return (
            <span
              key={`${asset.src}-${index}`}
              className={styles.preview}
              data-preview={index}
              data-shown={peeking && peek.index === index ? "true" : undefined}
              style={
                {
                  width: asset.width * scale,
                  height: asset.height * scale,
                  backgroundImage: asset.tone ? `url("${asset.tone}")` : undefined,
                } as CSSProperties
              }
            >
              <Image
                src={src}
                alt=""
                width={Math.round(asset.width * scale)}
                height={Math.round(asset.height * scale)}
                loading="eager"
                draggable={false}
              />
            </span>
          );
        })}
      </div>
    </nav>
  );
}
