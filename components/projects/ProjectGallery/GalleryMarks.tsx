"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import type { ProjectMediaSlot } from "@/content/projects/types";
import { galleryAsset, galleryStillSrc } from "@/lib/gallery/media";
import styles from "./GalleryMarks.module.scss";

/** The box a preview fits in, in CSS px. */
const PREVIEW_WIDTH = 192;
const PREVIEW_HEIGHT = 160;
/** Previews this close to the pointed one load along with it, so running down the column shows no gaps. */
const PRELOAD_REACH = 2;

type GalleryMarksProps = {
  media: readonly ProjectMediaSlot[];
  labels: readonly string[];
  current: number | null;
  zoomed: boolean;
  onPick: (index: number) => void;
};

/** `at`: the item that was open then. Once another one is, the preview has done its job. */
type Peek = { index: number; at: number | null; shown: boolean };

/**
 * One mark per item beside an opened one, for jumping further than the next. Pointing at a mark shows
 * what is there. For a mouse only: the styles leave the column out on touch screens and small windows.
 */
export function GalleryMarks({ media, labels, current, zoomed, onPick }: GalleryMarksProps) {
  const [peek, setPeek] = useState<Peek | null>(null);
  const visible = current !== null;
  const peeking = visible && peek?.shown && peek.at === current && peek.index !== current;
  const point = (index: number) => setPeek({ index, at: current, shown: true });
  const leave = () => setPeek((last) => last && { ...last, shown: false });

  return (
    <nav
      className={styles.marks}
      data-visible={visible ? "true" : undefined}
      data-zoomed={zoomed ? "true" : undefined}
      aria-label="Jump to media"
      onPointerLeave={leave}
      onBlur={leave}
    >
      <div className={styles.column}>
        <span className={styles.glass} aria-hidden="true" />
        {media.map((item, index) => {
          const asset = galleryAsset(item, false);
          const src = galleryStillSrc(item, asset);
          const scale = Math.min(PREVIEW_WIDTH / asset.width, PREVIEW_HEIGHT / asset.height);
          const near = peek !== null && Math.abs(peek.index - index) <= PRELOAD_REACH;
          return (
            <button
              key={`${asset.src}-${index}`}
              type="button"
              className={styles.mark}
              aria-label={`View ${labels[index]}`}
              aria-current={index === current ? "true" : undefined}
              tabIndex={visible ? 0 : -1}
              onPointerEnter={() => point(index)}
              onFocus={(event) => {
                if (event.currentTarget.matches(":focus-visible")) point(index);
              }}
              onClick={() => onPick(index)}
            >
              {src && near ? (
                <span
                  className={styles.preview}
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
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
