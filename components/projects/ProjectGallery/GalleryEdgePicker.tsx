"use client";

import { useEffect, useState, type RefObject } from "react";
import { DEFAULT_EDGE, EDGE_STYLES, isEdgeStyle, type EdgeStyle } from "@/lib/gallery/edges";
import type { GalleryStage } from "@/lib/gallery/stage";
import styles from "./GalleryEdgePicker.module.scss";

const STORAGE_KEY = "gallery-edge-2";

function storedEdge(): EdgeStyle {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isEdgeStyle(value) ? value : DEFAULT_EDGE;
  } catch {
    return DEFAULT_EDGE;
  }
}

/**
 * Temporary, and only on preview deployments: tries the ways the gallery can leave the screen. Goes away,
 * with the styles that were not chosen, once one is.
 */
export function GalleryEdgePicker({ stageRef, hidden }: { stageRef: RefObject<GalleryStage | null>; hidden: boolean }) {
  /* Only ever rendered in the browser, once the stage runs. */
  const [edge, setEdge] = useState<EdgeStyle>(storedEdge);

  useEffect(() => {
    stageRef.current?.setEdge(edge);
  }, [edge, stageRef]);

  const pick = (style: EdgeStyle) => {
    setEdge(style);
    try {
      window.localStorage.setItem(STORAGE_KEY, style);
    } catch {
      /* Private windows: the choice lasts as long as the page. */
    }
  };

  return (
    <div className={styles.picker} role="group" aria-label="Screen edge style" hidden={hidden}>
      {EDGE_STYLES.map((style) => (
        <button key={style} type="button" className={styles.option} aria-pressed={style === edge} onClick={() => pick(style)}>
          {style}
        </button>
      ))}
    </div>
  );
}
