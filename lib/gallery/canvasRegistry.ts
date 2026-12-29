/**
 * The gallery canvas is mounted once in the app shell and outlives route changes, so a preview that
 * flies in from a project card lands on the same surface the gallery then draws on. This module is
 * deliberately free of WebGL code: the shell imports it, the renderer is loaded only on project pages.
 */
let canvas: HTMLCanvasElement | null = null;

export function registerGalleryCanvas(node: HTMLCanvasElement | null) {
  canvas = node;
}

export function getGalleryCanvas() {
  return canvas;
}
