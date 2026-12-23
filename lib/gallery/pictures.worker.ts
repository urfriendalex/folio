/**
 * Fetches and decodes a gallery picture away from the page, and cuts it into strips that are each quick
 * to send to the GPU. See `pictures.ts`.
 */
import type { PictureReply, PictureRequest } from "./pictures";

/** The optimizer picks the format by this. The same as Chrome sends for an `<img>`, so that a picture the page
    already shows comes straight from the cache. */
const ACCEPT = "image/jxl,image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8";
const STRIP_PIXELS = 500_000;

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<PictureRequest>) => void) | null;
  postMessage(reply: PictureReply, transfer?: Transferable[]): void;
};

async function decode(src: string) {
  const response = await fetch(src, { headers: { Accept: ACCEPT } });
  if (!response.ok) throw new Error(`Gallery picture failed: ${response.status}`);
  const options: ImageBitmapOptions = { premultiplyAlpha: "none" };
  const whole = await createImageBitmap(await response.blob(), options);
  const { width, height } = whole;
  const rows = Math.max(16, Math.floor(STRIP_PIXELS / width));
  const strips: ImageBitmap[] = [];
  for (let y = 0; y < height; y += rows) {
    strips.push(await createImageBitmap(whole, 0, y, width, Math.min(rows, height - y), options));
  }
  whole.close();
  return { width, height, strips };
}

scope.onmessage = ({ data: { id, src } }) => {
  decode(src).then(
    (picture) => scope.postMessage({ id, picture }, picture.strips),
    () => scope.postMessage({ id, picture: null }),
  );
};
