/**
 * Joins each walker's `frame_XXXXX.txt` files into one `frames.txt` so a page load costs a single
 * request instead of one per frame. Run after changing the frames: `pnpm generate:ascii-bundles`.
 */
import fs from "node:fs";
import path from "node:path";

/** Keep in sync with FRAME_BUNDLE_SEPARATOR in components/Preloader/frameBundle.ts. */
export const FRAME_BUNDLE_SEPARATOR = "\f";

const asciiDir = new URL("../public/ascii/", import.meta.url).pathname;
const folders = ["clean-walk-01-dark/high", "clean-walk-01-light-invert/high"];

export function buildBundle(folder) {
  const dir = path.join(asciiDir, folder);
  const frames = fs
    .readdirSync(dir)
    .filter((file) => /^frame_\d+\.txt$/.test(file))
    .sort()
    .map((file) => fs.readFileSync(path.join(dir, file), "utf8"));

  if (!frames.length || frames.some((frame) => frame.includes(FRAME_BUNDLE_SEPARATOR))) {
    throw new Error(`Cannot bundle ASCII frames in ${folder}`);
  }

  return { file: path.join(dir, "frames.txt"), frames, source: frames.join(FRAME_BUNDLE_SEPARATOR) };
}

export const bundleFolders = folders;

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  for (const folder of folders) {
    const { file, frames, source } = buildBundle(folder);
    fs.writeFileSync(file, source);
    console.log(`${folder}: ${frames.length} frames → frames.txt`);
  }
}
