/**
 * Loading pictures for the gallery without holding up the page. Decoding one and sending it to the GPU
 * in one go takes longer than a frame of a 120 Hz screen lasts, right when it scrolls into view. A worker
 * decodes it and hands it over in strips instead, and the stage sends those one frame at a time.
 */
export type StripPicture = { width: number; height: number; strips: ImageBitmap[] };
/** The plain way, for browsers that cannot do that: the whole picture at once. */
export type WholePicture = { width: number; height: number; image: HTMLImageElement };
export type Picture = StripPicture | WholePicture;

export type PictureRequest = { id: number; src: string };
export type PictureReply = { id: number; picture: StripPicture | null };

const waiting = new Map<number, (picture: StripPicture | null) => void>();
let lastId = 0;
let worker: Worker | null | undefined;

function decoder() {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL("./pictures.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<PictureReply>) => {
      const done = waiting.get(data.id);
      waiting.delete(data.id);
      done?.(data.picture);
    };
    worker.onerror = () => {
      worker = null;
      waiting.forEach((done) => done(null));
      waiting.clear();
    };
  } catch {
    worker = null;
  }
  return worker;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      image
        .decode()
        .catch(() => undefined)
        .then(() => resolve(image));
    };
    image.onerror = () => reject(new Error(`Gallery texture failed: ${src}`));
    image.src = src;
  });
}

export async function loadPicture(src: string, inStrips: boolean): Promise<Picture> {
  const target = inStrips ? decoder() : null;
  if (target) {
    const picture = await new Promise<StripPicture | null>((resolve) => {
      const id = ++lastId;
      waiting.set(id, resolve);
      target.postMessage({ id, src: new URL(src, window.location.href).href } satisfies PictureRequest);
    });
    if (picture) return picture;
  }
  const image = await loadImage(src);
  return { width: image.naturalWidth, height: image.naturalHeight, image };
}

export function discardPicture(picture: Picture) {
  if ("strips" in picture) picture.strips.forEach((strip) => strip.close());
}
