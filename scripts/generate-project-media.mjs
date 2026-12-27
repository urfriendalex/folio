import fs from "node:fs/promises";
import path from "node:path";
import { execFile as execFileCallback } from "node:child_process";
import { promisify } from "node:util";
import sharp from "sharp";
import { optimizeProjectAssets } from "./optimize-project-assets.mjs";
import { PROJECT_MEDIA_ALTS } from "./project-media-alts.mjs";

const execFile = promisify(execFileCallback);

const rootDir = process.cwd();
const sourceDir = path.join(rootDir, "media/project-sources");
const outputDir = path.join(rootDir, "public/projects");
const generatedContentPath = path.join(rootDir, "content/projects/generated-media.ts");

/** When source duration exceeds this (seconds), encode a trimmed segment only (optional start/end; omitted → start 0, length DEFAULT_TRIM_SEGMENT_SEC). Shorter clips encode in full. */
const FULL_VIDEO_TRIM_THRESHOLD_SEC = 12;

/** Default excerpt length (seconds) when trimming long sources without an explicit end time. */
const DEFAULT_TRIM_SEGMENT_SEC = 12;

/** libx264 + yuv420p needs even dimensions; this adjusts by at most 1px per axis when odd. */
const FFMPEG_EVEN_YUV420 = "scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p";

/**
 * Lossless PNG — zlib level 9 with encoder effort just shy of maximum (marginal extra bytes vs effort 10, faster builds).
 */
const PNG_OUTPUT = {
  compressionLevel: 9,
  adaptiveFiltering: true,
  effort: 9,
};

/**
 * x264: lower CRF = higher quality / fewer artefacts (larger files). Gallery uses a slower preset for cleaner UI footage.
 */
const H264_PRESET_CARD = "slow";
const H264_PRESET_GALLERY = "slower";
/** Card hover clip — thumbnail.mov output. */
const H264_CRF_CARD = 20;
/** Inner gallery clips — CRF 20 is visually indistinguishable here (SSIM ≈ 0.99) at about half the bytes of CRF 16. */
const H264_CRF_GALLERY = 20;

/** ffmpeg filter: decode frame index 0 (accurate first frame, not keyframe-seek). */
const FFMPEG_FIRST_FRAME = "select=eq(n\\,0)";

const projectSlugs = [
  "studio-iskra",
  "ohgotmi",
  "axiros-axf-axess",
  "portfolio-v1-yansons",
  "kinoproby",
  "diana-milkanova",
];

const thumbnailPosterPositionBySlug = {
  "studio-iskra": "top",
  "ohgotmi": "centre",
  "axiros-axf-axess": "top",
  "portfolio-v1-yansons": "centre",
  "kinoproby": "centre",
  "diana-milkanova": "centre",
};

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const VIDEO_EXTENSIONS = new Set([".mov", ".mp4"]);

/** Reserved for project cards only — never duplicated into the gallery strip. */
const GALLERY_SKIP_FILENAMES = new Set(["thumbnail.mov", "thumbnail.png"]);

/**
 * Captures left out of the gallery. The local sources stay put; each keeps its number, so the files after it
 * are not renamed.
 */
const UNPUBLISHED_SOURCES_BY_SLUG = {
  "axiros-axf-axess": new Set([
    "fm-lists-interaction.mov",
    "Screenshot 2026-05-04 at 11.09.33 PM.png",
    "Screenshot 2026-05-04 at 11.12.57 PM.png",
    "tree-view.mov",
  ]),
};

/**
 * Parts of a source to cover in the published version. The local sources stay untouched.
 * `clip` is a strip with the same frame times as the recording, drawn over it at `left`/`top`: it shows the
 * page without the browser's link address. `fill` is a flat box over a still.
 */
const coversDir = path.join(rootDir, "media/project-covers");
const COVERS_BY_SLUG = {
  "axiros-axf-axess": {
    "thumbnail.mov": { clip: "thumbnail.mp4", left: 0, top: 1004 },
    "dark-theme-simple-video.mov": { clip: "dark-theme-simple-video.mp4", left: 0, top: 1004 },
    "menu-hover-colored-theme-search.mov": {
      clip: "menu-hover-colored-theme-search.mp4",
      left: 0,
      top: 1004,
    },
    "light-device-view.jpg": { fill: "#e4e4e4", left: 630, top: 616, width: 140, height: 20 },
  },
};

/** True if this filename is a gallery-eligible image or video extension. */
function isGalleryMediaFilename(name) {
  const ext = path.extname(name).toLowerCase();
  return IMAGE_EXTENSIONS.has(ext) || VIDEO_EXTENSIONS.has(ext);
}

/** macOS writes a narrow no-break space before AM/PM in screenshot names. */
function normalizeSourceName(filename) {
  return filename.replace(/\s/g, " ");
}

/** Written alt text for a source; falls back to its filename, with a warning, until one is added. */
function altForSource(slug, filename) {
  const written = PROJECT_MEDIA_ALTS[slug]?.[normalizeSourceName(filename)];
  if (written) return written;

  console.warn(`  ${slug}: no alt text for "${filename}". Add it to scripts/project-media-alts.mjs.`);
  const base = path.basename(filename, path.extname(filename));
  const spaced = base.replace(/[-_]+/g, " ").trim();
  return spaced.length ? spaced : filename;
}

/**
 * Gallery = every supported image/video in `media/project-sources/<slug>/` except thumbnail.* (card-only).
 * Sorted by filename (`localeCompare`) so order is stable and git-friendly. Override display order in
 * `content/projects/project-media-order.ts` if needed.
 */
async function discoverGalleryMedia(slug) {
  const dir = path.join(sourceDir, slug);
  const entries = await fs.readdir(dir);

  const unsupported = [];
  const mediaNames = [];

  for (const name of entries) {
    if (name.startsWith(".") || name === ".DS_Store") continue;
    if (GALLERY_SKIP_FILENAMES.has(name)) continue;
    if (isGalleryMediaFilename(name)) {
      mediaNames.push(name);
    } else {
      unsupported.push(name);
    }
  }

  mediaNames.sort((a, b) => a.localeCompare(b));

  if (unsupported.length > 0) {
    const useColor = stdoutSupportsAnsi();
    const msg = `${slug}: skipping non-gallery files (${unsupported.join(", ")})`;
    console.warn(useColor ? `  ${paint(useColor, ansi.dim, msg)}` : `  ${msg}`);
  }

  if (mediaNames.length === 0) {
    throw new Error(
      `Project "${slug}": no gallery media in ${dir}. Add .png/.jpg/.webp/.mov/.mp4 files (thumbnail.mov/png are card-only and excluded from the strip).`,
    );
  }

  const unpublished = UNPUBLISHED_SOURCES_BY_SLUG[slug];

  return mediaNames.flatMap((source, index) => {
    if (unpublished?.has(normalizeSourceName(source))) return [];

    const ext = path.extname(source).toLowerCase();
    const kind = VIDEO_EXTENSIONS.has(ext) ? "video" : "image";

    return {
      kind,
      number: index + 1,
      alt: altForSource(slug, source),
      desktop: { source },
    };
  });
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

/**
 * Ensures `public/projects` exists. Clean mode removes only generator-owned project directories,
 * preserving checked-in curated captures that do not have local source folders.
 */
async function prepareOutputDir({ cleanPublicProjects }) {
  if (cleanPublicProjects) {
    await Promise.all(
      projectSlugs.map((slug) =>
        fs.rm(path.join(outputDir, slug), { recursive: true, force: true }),
      ),
    );
  }
  await ensureDir(outputDir);
}

function parseCliArgs(argv) {
  const filtered = argv.slice(2);
  const cleanPublicProjects = filtered.includes("--clean-public-projects");
  const wantsHelp = filtered.includes("--help") || filtered.includes("-h");
  const unknown = filtered.filter(
    (a) => !["--clean-public-projects", "--help", "-h"].includes(a),
  );

  return { cleanPublicProjects, wantsHelp, unknown };
}

function encodeStepTotal(project) {
  let n = 0;
  n += 1;
  if (project.thumbnail.desktop.video) {
    n += 1;
  }
  if (project.thumbnail.mobile) {
    n += 1;
    if (project.thumbnail.mobile.video) {
      n += 1;
    }
  }

  for (const slot of project.media) {
    if (slot.reuseThumbnail) {
      n += 1;
      continue;
    }
    const variantSteps = slot.kind === "video" ? 2 : 1;
    n += variantSteps;
    if (slot.mobile) {
      n += slot.kind === "video" ? 2 : 1;
    }
  }

  return n;
}

function stderrSupportsAnsi() {
  if (process.env.NO_COLOR !== undefined && process.env.NO_COLOR !== "") {
    return false;
  }
  if (process.env.FORCE_COLOR === "1" || process.env.FORCE_COLOR === "true") {
    return true;
  }
  return Boolean(process.stderr.isTTY);
}

/** Respect https://no-color.org/ and common FORCE_COLOR usage (pnpm/npm/Vercel-style). */
function stdoutSupportsAnsi() {
  if (process.env.NO_COLOR !== undefined && process.env.NO_COLOR !== "") {
    return false;
  }
  if (process.env.FORCE_COLOR === "1" || process.env.FORCE_COLOR === "true") {
    return true;
  }
  return Boolean(process.stdout.isTTY);
}

const ansi = {
  reset: "\x1b[0m",
  dim: "\x1b[2m",
  bold: "\x1b[1m",
  cyan: "\x1b[36m",
  brightCyan: "\x1b[96m",
  green: "\x1b[32m",
  brightGreen: "\x1b[92m",
  gray: "\x1b[90m",
  red: "\x1b[31m",
};

function paint(enabled, code, text) {
  return enabled ? `${code}${text}${ansi.reset}` : text;
}

function divider(enabled) {
  const cols = typeof process.stdout.columns === "number" ? process.stdout.columns : 56;
  const len = Math.max(28, Math.min(cols - 2, 72));
  console.log(enabled ? `${ansi.dim}${"─".repeat(len)}${ansi.reset}` : "-".repeat(len));
}

const PROGRESS_BAR_FILLED = "█";
const PROGRESS_BAR_EMPTY = "░";
const PROGRESS_BAR_WIDTH = 24;

function createProgressState(total) {
  let i = 0;
  const w = String(Math.max(total, 1)).length;
  const color = stdoutSupportsAnsi();

  return {
    tick(label) {
      i += 1;
      const pct = total ? Math.min(100, Math.round((100 * i) / total)) : 100;

      let filledSeg = total ? Math.round((PROGRESS_BAR_WIDTH * i) / total) : PROGRESS_BAR_WIDTH;
      if (i > 0 && i < total && filledSeg === 0) {
        filledSeg = 1;
      }
      if (i >= total) {
        filledSeg = PROGRESS_BAR_WIDTH;
      }

      const filledStr = PROGRESS_BAR_FILLED.repeat(filledSeg);
      const emptyStr = PROGRESS_BAR_EMPTY.repeat(PROGRESS_BAR_WIDTH - filledSeg);
      const bar =
        color && filledSeg > 0
          ? `${ansi.brightCyan}${filledStr}${ansi.gray}${emptyStr}${ansi.reset}`
          : `${filledStr}${emptyStr}`;

      const idx = `${String(i).padStart(w, " ")}/${total}`;
      const bullet = color ? `${ansi.cyan}❯${ansi.reset}` : ">";
      const countPart = color ? `${ansi.bold}${idx}${ansi.reset}` : idx;

      console.log(
        `  ${bullet} ${bar}  ${paint(color, ansi.dim, `${String(pct).padStart(3)}%`)}  ${countPart}  ${paint(color, ansi.dim, label)}`,
      );
    },
  };
}

const { cleanPublicProjects, wantsHelp, unknown } = parseCliArgs(process.argv);

if (wantsHelp) {
  console.log(`Usage: node scripts/generate-project-media.mjs [options]

Options:
  --clean-public-projects   Delete and rebuild generator-owned project folders; curated folders are preserved.
  --help, -h                Show this message.

By default each project folder (public/projects/<slug>/) is removed and recreated so outputs exactly match this run — no leftover media-* or thumbnails for that slug.

Gallery inputs: all supported images/videos in each media/project-sources/<slug>/ folder except thumbnail.mov / thumbnail.png (card-only). Sorted by filename; reorder on the site via content/projects/project-media-order.ts.

Progress styling uses Unicode (█░ ❯ ✓ …) and ANSI colors when stdout is a TTY; set NO_COLOR to disable colors. FORCE_COLOR=1 forces colors (e.g. when piping to tools that support ANSI).
`);
  process.exit(0);
}

if (unknown.length) {
  const errColor = stderrSupportsAnsi();
  console.error(`  ${paint(errColor, ansi.red, "✖")} Unknown argument(s): ${unknown.join(", ")}`);
  console.error(`  ${paint(errColor, ansi.dim, "Try --help for usage.")}`);
  process.exit(1);
}

function sourcePath(projectSlug, file) {
  return path.join(sourceDir, projectSlug, file);
}

function publicPath(projectSlug, file) {
  return `/projects/${projectSlug}/${file}`;
}

async function pathExists(filePath) {
  try {
    await fs.stat(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Expects `thumbnail.png` next to `thumbnail.mov` (mirroring project-media-organized).
 * If `thumbnail.png` is missing but `thumbnail.mov` exists, writes `thumbnail.png` from its first decoded frame (same rule as gallery posters).
 */
async function ensureThumbnailPng(slug) {
  const dir = path.join(sourceDir, slug);
  const pngPath = path.join(dir, "thumbnail.png");
  if (await pathExists(pngPath)) return;

  const movPath = path.join(dir, "thumbnail.mov");
  if (!(await pathExists(movPath))) {
    throw new Error(
      `Project "${slug}": missing thumbnail.png (card poster). Add it next to thumbnail.mov under media/project-sources/${slug}/.`,
    );
  }

  const tmp = `${pngPath}.derive.tmp.png`;
  const useColor = stdoutSupportsAnsi();
  const slugTag = useColor ? `${ansi.dim}(${slug})${ansi.reset}` : `(${slug})`;
  const arrow = useColor ? `${ansi.dim}↳${ansi.reset}` : ">";
  console.log(`  ${arrow} deriving thumbnail.png ← thumbnail.mov  ${slugTag}`);
  await execFile("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-i",
    movPath,
    "-vf",
    FFMPEG_FIRST_FRAME,
    "-frames:v",
    "1",
    tmp,
  ]);
  try {
    await sharp(tmp, { limitInputPixels: false }).png(PNG_OUTPUT).toFile(pngPath);
  } finally {
    await fs.unlink(tmp).catch(() => {});
  }
}

async function resolveProjects() {
  const projects = [];
  for (const slug of projectSlugs) {
    await ensureThumbnailPng(slug);
    const media = await discoverGalleryMedia(slug);
    projects.push({
      slug,
      thumbnail: {
        desktop: {
          poster: {
            source: "thumbnail.png",
            position: thumbnailPosterPositionBySlug[slug] ?? "centre",
          },
          video: { source: "thumbnail.mov" },
        },
      },
      media,
    });
  }
  return projects;
}

function rasterPipeline(projectSlug, file) {
  return sharp(sourcePath(projectSlug, file), { limitInputPixels: false }).rotate().withMetadata();
}

function toDurationSeconds(start, end) {
  return Math.max(0.4, Number((end - start).toFixed(3)));
}

function resolvedTrimSegment(start, end) {
  const s = typeof start === "number" && Number.isFinite(start) ? start : 0;
  let e = typeof end === "number" && Number.isFinite(end) ? end : s + DEFAULT_TRIM_SEGMENT_SEC;
  if (!(e > s)) {
    e = s + DEFAULT_TRIM_SEGMENT_SEC;
  }
  return { start: s, end: e };
}

async function ffprobeFormatDurationSeconds(filePath) {
  const { stdout } = await execFile("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);

  const parsed = parseFloat(String(stdout).trim());
  return Number.isFinite(parsed) ? parsed : NaN;
}

async function ffprobeVideoDimensions(filePath) {
  const { stdout } = await execFile("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height",
    "-of",
    "json",
    filePath,
  ]);

  const payload = JSON.parse(stdout);
  return {
    width: payload.streams?.[0]?.width,
    height: payload.streams?.[0]?.height,
  };
}

async function buildThumbnailImage(projectSlug, file, outputPath) {
  const output = await rasterPipeline(projectSlug, file).png(PNG_OUTPUT).toFile(outputPath);

  return {
    width: output.width,
    height: output.height,
  };
}

async function buildGalleryImage(projectSlug, file, outputPath) {
  const pipeline = rasterPipeline(projectSlug, file);
  const cover = COVERS_BY_SLUG[projectSlug]?.[file];
  if (cover) {
    const { fill: background, left, top, width, height } = cover;
    pipeline.composite([{ input: { create: { width, height, channels: 3, background } }, left, top }]);
  }
  const output = await pipeline.png(PNG_OUTPUT).toFile(outputPath);

  return {
    width: output.width,
    height: output.height,
  };
}

async function extractVideoFirstFramePoster(projectSlug, sourceRelativePath, outputPath) {
  const inputPath = sourcePath(projectSlug, sourceRelativePath);
  const tmp = `${outputPath}.frame.tmp.png`;
  await execFile("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-i",
    inputPath,
    "-vf",
    FFMPEG_FIRST_FRAME,
    "-frames:v",
    "1",
    tmp,
  ]);
  try {
    const output = await sharp(tmp, { limitInputPixels: false }).png(PNG_OUTPUT).toFile(outputPath);
    return {
      width: output.width,
      height: output.height,
    };
  } finally {
    await fs.unlink(tmp).catch(() => {});
  }
}

async function encodeMp4Clip(projectSlug, file, outputPath, start, end, { preset, crf }) {
  const inputPath = sourcePath(projectSlug, file);
  const sourceDurationSec = await ffprobeFormatDurationSeconds(inputPath);
  const trim =
    Number.isFinite(sourceDurationSec) && sourceDurationSec > FULL_VIDEO_TRIM_THRESHOLD_SEC;

  const args = ["-y"];
  /** Goes after every input, so it limits the output and not the cover clip. */
  const outputLength = [];
  if (trim) {
    const { start: ss, end: ee } = resolvedTrimSegment(start, end);
    args.push("-ss", `${ss}`, "-i", inputPath);
    outputLength.push("-t", `${toDurationSeconds(ss, ee)}`);
  } else {
    args.push("-i", inputPath);
  }

  const cover = COVERS_BY_SLUG[projectSlug]?.[file];
  if (cover) {
    args.push(
      "-i",
      path.join(coversDir, projectSlug, cover.clip),
      "-filter_complex",
      `[0:v][1:v]overlay=${cover.left}:${cover.top},${FFMPEG_EVEN_YUV420}`,
    );
  } else {
    args.push("-vf", FFMPEG_EVEN_YUV420);
  }

  args.push(
    ...outputLength,
    "-an",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-preset",
    preset,
    "-crf",
    `${crf}`,
    "-movflags",
    "+faststart",
    "-map_metadata",
    "-1",
    outputPath,
  );

  await execFile("ffmpeg", args);
  return ffprobeVideoDimensions(outputPath);
}

async function buildThumbnailVideo(projectSlug, file, outputPath, start, end) {
  return encodeMp4Clip(projectSlug, file, outputPath, start, end, {
    preset: H264_PRESET_CARD,
    crf: H264_CRF_CARD,
  });
}

async function buildGalleryVideo(projectSlug, file, outputPath, start, end) {
  return encodeMp4Clip(projectSlug, file, outputPath, start, end, {
    preset: H264_PRESET_GALLERY,
    crf: H264_CRF_GALLERY,
  });
}

async function buildThumbnailVariant(project, projectDir, variant, suffix = "", progress) {
  const cardLabel = suffix ? "card mobile" : "card desktop";
  const posterName = `thumbnail${suffix}.png`;
  const posterOutputPath = path.join(projectDir, posterName);
  progress.tick(`${project.slug} · ${cardLabel} · poster PNG`);
  const posterMeta = await buildThumbnailImage(
    project.slug,
    variant.poster.source,
    posterOutputPath,
  );

  let videoMeta;
  if (variant.video) {
    const videoName = `thumbnail${suffix}.mp4`;
    progress.tick(`${project.slug} · ${cardLabel} · hover MP4`);
    videoMeta = await buildThumbnailVideo(
      project.slug,
      variant.video.source,
      path.join(projectDir, videoName),
      variant.video.start,
      variant.video.end,
    );
  }

  return {
    poster: publicPath(project.slug, posterName),
    video: videoMeta ? publicPath(project.slug, `thumbnail${suffix}.mp4`) : undefined,
    width: posterMeta.width,
    height: posterMeta.height,
  };
}

async function buildMediaVariant(project, projectDir, slot, variantName, variant, kind, progress) {
  const suffix = variantName === "mobile" ? "-mobile" : "";
  const baseName = `media-${String(slot.number).padStart(2, "0")}${suffix}`;
  const variantLabel = variantName === "mobile" ? "mobile" : "desktop";

  if (kind === "image") {
    const fileName = `${baseName}.png`;
    const outputPath = path.join(projectDir, fileName);
    progress.tick(`${project.slug} · ${baseName} · ${variantLabel} · image → PNG`);
    const meta = await buildGalleryImage(project.slug, variant.source, outputPath);

    return {
      src: publicPath(project.slug, fileName),
      width: meta.width,
      height: meta.height,
    };
  }

  const fileName = `${baseName}.mp4`;
  const outputPath = path.join(projectDir, fileName);
  const posterName = `${baseName}-poster.png`;
  const posterPath = path.join(projectDir, posterName);

  progress.tick(`${project.slug} · ${baseName} · ${variantLabel} · poster frame`);
  const posterMeta = await extractVideoFirstFramePoster(project.slug, variant.source, posterPath);
  const poster = {
    src: publicPath(project.slug, posterName),
    width: posterMeta.width,
    height: posterMeta.height,
  };

  progress.tick(`${project.slug} · ${baseName} · ${variantLabel} · video → MP4`);
  const meta = await buildGalleryVideo(project.slug, variant.source, outputPath, variant.start, variant.end);

  return {
    src: publicPath(project.slug, fileName),
    poster: poster?.src,
    width: meta.width,
    height: meta.height,
  };
}

async function buildProjectMedia(project, progress) {
  const projectDir = path.join(outputDir, project.slug);
  await fs.rm(projectDir, { recursive: true, force: true });
  await ensureDir(projectDir);

  const thumbnail = {
    desktop: await buildThumbnailVariant(project, projectDir, project.thumbnail.desktop, "", progress),
    mobile: project.thumbnail.mobile
      ? await buildThumbnailVariant(project, projectDir, project.thumbnail.mobile, "-mobile", progress)
      : undefined,
  };

  const media = [];

  for (const slot of project.media) {
    const slotLabel = `media-${String(slot.number).padStart(2, "0")}`;

    if (slot.reuseThumbnail) {
      progress.tick(`${project.slug} · ${slotLabel} · reuse card thumbnail`);
      media.push({
        kind: "video",
        alt: slot.alt,
        loop: slot.loop ?? true,
        desktop: {
          src: thumbnail.desktop.video ?? thumbnail.desktop.poster,
          poster: thumbnail.desktop.poster,
          width: thumbnail.desktop.width,
          height: thumbnail.desktop.height,
        },
        mobile: thumbnail.mobile
          ? {
              src: thumbnail.mobile.video ?? thumbnail.mobile.poster,
              poster: thumbnail.mobile.poster,
              width: thumbnail.mobile.width,
              height: thumbnail.mobile.height,
            }
          : undefined,
      });
      continue;
    }

    const desktop = await buildMediaVariant(project, projectDir, slot, "desktop", slot.desktop, slot.kind, progress);
    const mobile = slot.mobile
      ? await buildMediaVariant(project, projectDir, slot, "mobile", slot.mobile, slot.kind, progress)
      : undefined;

    media.push({
      kind: slot.kind,
      alt: slot.alt,
      loop: slot.kind === "video" ? slot.loop ?? true : undefined,
      desktop,
      mobile,
    });
  }

  return {
    thumbnail,
    media,
  };
}

function renderGeneratedFile(payload) {
  return `import type { ProjectEntry } from "./types";\n` +
    `import { curatedProjectMedia } from "./curated-media";\n\n` +
    `type ProjectGeneratedMedia = Pick<ProjectEntry, "thumbnail" | "media">;\n\n` +
    `export const generatedProjectMedia = {\n` +
    `  ...curatedProjectMedia,\n` +
    `${JSON.stringify(payload, null, 2).slice(2)} satisfies Record<string, ProjectGeneratedMedia>;\n`;
}

console.log("");
const useColor = stdoutSupportsAnsi();
divider(useColor);
const relSrc = path.relative(rootDir, sourceDir);
console.log(
  useColor
    ? `  ${ansi.cyan}◆${ansi.reset} ${ansi.bold}Scan sources${ansi.reset}  ${paint(useColor, ansi.dim, `${projectSlugs.length} slugs · ${relSrc}`)}`
    : `Scanning sources (${projectSlugs.length} slugs under ${relSrc}) …`,
);
const projects = await resolveProjects();

const encodeTotal =
  projects.reduce((sum, p) => sum + encodeStepTotal(p), 0) + 1;
const progress = createProgressState(encodeTotal);

divider(useColor);
console.log(
  useColor
    ? `  ${ansi.cyan}◆${ansi.reset} ${ansi.bold}Encode${ansi.reset}  ${paint(useColor, ansi.dim, `${encodeTotal} steps · ends with generated-media.ts`)}`
    : `Encoding → ${encodeTotal} steps (includes generated-media.ts)`,
);
console.log("");

await prepareOutputDir({ cleanPublicProjects });
if (cleanPublicProjects) {
  const relOut = path.relative(rootDir, outputDir) || outputDir;
  console.log(
    useColor
      ? `  ${ansi.dim}◇ cleaned ${relOut}${ansi.reset}`
      : `Cleaned ${relOut}`,
  );
  console.log("");
}

const generatedMedia = {};
for (const project of projects) {
  generatedMedia[project.slug] = await buildProjectMedia(project, progress);
}

progress.tick("write content/projects/generated-media.ts");
await fs.writeFile(generatedContentPath, renderGeneratedFile(generatedMedia));
await optimizeProjectAssets(outputDir);
divider(useColor);
const relOutDone = path.relative(rootDir, outputDir) || outputDir;
console.log(
  useColor
    ? `  ${paint(useColor, ansi.brightGreen, "✓")} ${ansi.bold}Done${ansi.reset}  ${paint(useColor, ansi.dim, `${projects.length} projects → ${relOutDone}`)}`
    : `Done — ${projects.length} projects → ${relOutDone}`,
);
console.log("");
