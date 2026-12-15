/**
 * Gallery order overrides per project. Basenames match `desktop.src` under `/projects/<slug>/`
 * (e.g. `media-02.mp4`, `media-05.png`). Lower `orderIndex` appears first.
 *
 * Without overrides, order follows **sorted filenames** in `media/project-sources/<slug>/` after generation.
 *
 * Slots you omit keep their relative order after any numbered entries (stable fallback).
 * To interleave precisely, assign an index to every asset you care about.
 *
 * This file is not overwritten by `pnpm generate:project-media` — unlike edits inside
 * `generated-media.ts`.
 *
 * @example
 * ```ts
 * export const projectMediaOrderIndexBySlug: Partial<
 *   Record<string, Partial<Record<string, number>>>
 * > = {
 *   "studio-iskra": {
 *     "media-02.mp4": 1,
 *     "media-01.mp4": 2,
 *   },
 * };
 * ```
 */
export const projectMediaOrderIndexBySlug: Partial<
  Record<string, Partial<Record<string, number>>>
> = {
  "y2k-warsaw": {
    "media-01-v3.mp4": 1,
    "media-02-v3.mp4": 2,
    "media-03-v3.mp4": 3,
    "media-05-v3.mp4": 4,
    "media-06-v3.mp4": 5,
    "media-07-v3.mp4": 6,
    "media-08-v3.mp4": 7,
    "media-10-v3.mp4": 8,
    "media-11-v3.mp4": 9,
    "media-04.png": 10,
    "media-09.png": 11,
  },
  "full-course-studio": {
    "media-01.mp4": 1,
    "media-02.mp4": 2,
    "media-03.mp4": 3,
    "media-04.mp4": 4,
    "media-05.mp4": 5,
    "media-06.mp4": 6,
    "media-07.mp4": 7,
    "media-08.mp4": 8,
  },
  lumano: {
    "thumbnail.mp4": 0,
    "media-01-v7.mp4": 1,
    "media-02-v7.mp4": 2,
    "media-12-v7.png": 3,
    "media-03-v7.mp4": 4,
    "media-06-v7.mp4": 5,
    "media-10-v7.mp4": 6,
    "media-04-v7.mp4": 7,
    "media-08-v7.mp4": 8,
    "media-11-v7.png": 9,
    "media-07-v7.mp4": 10,
    "media-09-v7.mp4": 11,
    "media-05-v7.mp4": 12,
  },
  "mon-nom-bakery": {
    "media-04.mp4": 1,
    "media-05.mp4": 2,
    "media-01.png": 3,
    "media-03.png": 4,
  },
  "lina-tsapova": {
    "media-04.mp4": 1,
    "media-01.png": 2,
    "media-05.mp4": 3,
    "media-02.png": 4,
    "media-06.mp4": 5,
    "media-03.png": 6,
  },
  "axiros-axf-axess": {
    "media-06.png": 1,
  },
  ohgotmi: {
    "media-07.mp4": 1,
  },
  "studio-iskra": {
    "media-07.mp4": 1,
  },
  "diana-milkanova": {
    "media-03.mp4": 1,
    "media-04.mp4": 2,
  },
  /**
   * Photo Day series. Motion leads each chapter. New stills that sat between
   * clips were removed; the kept registration and Blooming Diva landing stills stay.
   */
  "pastel-muse": {
    "media-05.png": 1,
    "media-04.mp4": 2,
    "media-01.mp4": 3,
    "media-02.mp4": 4,
    "media-07.png": 5,
    "media-10.png": 6,
    "media-08.mp4": 7,
    "media-03.mp4": 8,
    "media-09.mp4": 9,
    "media-13.mp4": 10,
  },
};
