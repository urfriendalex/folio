import type { ProjectMediaAsset, ProjectMediaSlot } from "@/content/projects/types";

/** Widths `next/image` accepts by default (deviceSizes); any other `w` is rejected with a 400. */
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
export function optimizedImageUrl(src: string, targetPx: number, quality = 75): string {
  if (!src.startsWith("/")) {
    return src;
  }
  const width =
    OPTIMIZER_WIDTHS.find((candidate) => candidate >= targetPx)
    ?? OPTIMIZER_WIDTHS[OPTIMIZER_WIDTHS.length - 1];
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality}`;
}
