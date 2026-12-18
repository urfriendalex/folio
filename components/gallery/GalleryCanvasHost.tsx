"use client";

import { useCallback, useEffect } from "react";
import { registerGalleryCanvas } from "@/lib/gallery/canvasRegistry";
import { startGalleryFlight } from "@/lib/gallery/flight";
import styles from "./GalleryCanvasHost.module.scss";

let stageChunkRequested = false;

/** The renderer is only needed on project pages; fetch it while a visitor is choosing a project. */
function prefetchStage() {
  if (stageChunkRequested) return;
  stageChunkRequested = true;
  import("@/lib/gallery/stage").catch(() => {
    stageChunkRequested = false;
  });
}

function cardFromEvent(event: Event) {
  const target = event.target;
  return target instanceof Element ? target.closest<HTMLElement>("[data-gallery-flight-card]") : null;
}

/**
 * The project gallery's WebGL surface. Lives in the app shell (inside `<main>`, so it sits above the
 * page background and below the project toolbar) and survives route changes, which is what lets a
 * card preview fly into a project. Hidden until a gallery attaches; the renderer loads on demand.
 *
 * Also starts those flights: any link inside a `[data-gallery-flight-card]` that goes to that card's
 * project lifts the card's `[data-gallery-flight-media]` preview on click.
 */
export function GalleryCanvasHost() {
  const setCanvas = useCallback((node: HTMLCanvasElement | null) => {
    registerGalleryCanvas(node);
  }, []);

  useEffect(() => {
    const onPointerOver = (event: PointerEvent) => {
      if (cardFromEvent(event)) prefetchStage();
    };

    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const card = cardFromEvent(event);
      const slug = card?.dataset.galleryFlightCard;
      if (!card || !slug) return;
      const anchor = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target === "_blank") return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== `/projects/${slug}`) return;
      prefetchStage();
      startGalleryFlight(slug, card.querySelector<HTMLElement>("[data-gallery-flight-media]"));
    };

    document.addEventListener("pointerover", onPointerOver, { passive: true });
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return <canvas ref={setCanvas} className={styles.canvas} data-gallery-stage="true" aria-hidden="true" />;
}
