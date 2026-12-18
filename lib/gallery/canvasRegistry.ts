/**
 * The gallery canvas is mounted once in the app shell and outlives route changes, so a preview that
 * flies in from a project card lands on the same surface the gallery then draws on. This module is
 * deliberately free of WebGL code: the shell imports it, the renderer is loaded only on project pages.
 */
let canvas: HTMLCanvasElement | null = null;
const listeners = new Set<(node: HTMLCanvasElement | null) => void>();

export function registerGalleryCanvas(node: HTMLCanvasElement | null) {
  canvas = node;
  listeners.forEach((listener) => listener(node));
}

export function getGalleryCanvas() {
  return canvas;
}

export function onGalleryCanvas(listener: (node: HTMLCanvasElement | null) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
