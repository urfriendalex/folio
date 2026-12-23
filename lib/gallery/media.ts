import type { ProjectMediaAsset, ProjectMediaSlot } from "@/content/projects/types";

/** Widths `next/image` accepts by default for large pictures (deviceSizes); one it does not know gets a 400. */
const OPTIMIZER_WIDTHS = [640, 750, 828, 1080, 1200, 1920, 2048, 3840] as const;

export function galleryAsset(media: ProjectMediaSlot, mobile: boolean): ProjectMediaAsset {
  return mobile && media.mobile ? media.mobile : media.desktop;
}

/** The still that stands for the slot: the image itself, or a clip's poster. */
export function galleryStillSrc(media: ProjectMediaSlot, asset: ProjectMediaAsset): string | null {
  if (media.kind === "video") {
    return asset.poster ?? null;
  }
  return asset.src;
}

/**
 * The optimizer URL `next/image` would request for this source at roughly `targetPx` wide.
 * Going through it gives the gallery the same AVIF/WebP derivatives and CDN cache as the DOM images,
 * so a still that was already shown as an `<img>` is usually a cache hit as a texture.
 */
export function optimizedImageUrl(src: string, targetPx: number): string {
  const width =
    OPTIMIZER_WIDTHS.find((candidate) => candidate >= targetPx)
    ?? OPTIMIZER_WIDTHS[OPTIMIZER_WIDTHS.length - 1];
  return optimizerUrl(src, width);
}

/**
 * A copy of the still small enough to have all of them early (a few KB each). It stands in for the large
 * one until that is there, and is the preview beside the marks: the same address, so one download for both.
 */
export function previewImageUrl(src: string, mobile: boolean): string {
  /* Both are among the default imageSizes. */
  return optimizerUrl(src, mobile ? 256 : 384);
}

function optimizerUrl(src: string, width: number) {
  return src.startsWith("/") ? `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75` : src;
}
