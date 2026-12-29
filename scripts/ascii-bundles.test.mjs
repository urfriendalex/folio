import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildBundle, bundleFolders, FRAME_BUNDLE_SEPARATOR } from "./generate-ascii-bundles.mjs";

test("checked-in walker bundles match their source frames", () => {
  for (const folder of bundleFolders) {
    const { file, frames, source } = buildBundle(folder);
    const bundle = fs.readFileSync(file, "utf8");
    assert.equal(bundle, source, `${folder}/frames.txt is stale: run pnpm generate:ascii-bundles`);
    assert.equal(bundle.split(FRAME_BUNDLE_SEPARATOR).length, frames.length);
    assert.equal(frames.length, 37);
  }
});

test("the head script fetches the bundle the walker asks for", () => {
  const loader = fs.readFileSync(new URL("../components/Preloader/frameBundle.ts", import.meta.url), "utf8");
  const layout = fs.readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.match(loader, /FRAME_BUNDLE_SEPARATOR = "\\f"/);
  assert.match(layout, /FRAME_BUNDLE_GLOBAL/);
});
