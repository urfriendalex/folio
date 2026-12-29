/**
 * All frames of a walker in one file (built by `scripts/generate-ascii-bundles.mjs`). The document head
 * starts this request before any script has loaded, and the preloader and the hero share the result, so
 * the figure is ready as soon as React is.
 */
const FRAME_BUNDLE_SEPARATOR = "\f";
/** `window` key where the head script leaves its request: `{ url, text }`. */
export const FRAME_BUNDLE_GLOBAL = "__walkerFrameBundle";

type HeadRequest = { url: string; text: Promise<string | null> };

const bundles = new Map<string, Promise<string[] | null>>();

export function getFrameBundleUrl(frameFolder: string, quality: string) {
  return `/${frameFolder}/${quality}/frames.txt`;
}

async function fetchBundle(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}

async function readBundle(url: string): Promise<string[] | null> {
  const head = (window as unknown as Record<string, HeadRequest | undefined>)[FRAME_BUNDLE_GLOBAL];
  const source = (head?.url === url ? await head.text : null) ?? (await fetchBundle(url));
  return source ? source.split(FRAME_BUNDLE_SEPARATOR) : null;
}

/** Resolves to `null` when the bundle is unavailable; callers then load the frames one by one. */
export function loadFrameBundle(frameFolder: string, quality: string): Promise<string[] | null> {
  const url = getFrameBundleUrl(frameFolder, quality);
  let bundle = bundles.get(url);

  if (!bundle) {
    bundle = readBundle(url);
    bundles.set(url, bundle);
    void bundle.then((frames) => {
      if (!frames) {
        bundles.delete(url);
      }
    });
  }

  return bundle;
}
