import type { KeyboardEvent } from "react";

/**
 * Arrow keys inside a grid of buttons (dates, times): one Tab stop for the whole grid, arrows within it.
 * Up and down go by what is on screen, so gaps and uneven rows need no bookkeeping.
 */
export function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (index < 0) return;

  let target: HTMLButtonElement | undefined;

  if (event.key === "ArrowRight") target = buttons[index + 1];
  else if (event.key === "ArrowLeft") target = buttons[index - 1];
  else if (event.key === "Home") target = buttons[0];
  else if (event.key === "End") target = buttons[buttons.length - 1];
  else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const from = buttons[index].getBoundingClientRect();
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const distance = (button: HTMLButtonElement) => {
      const box = button.getBoundingClientRect();
      const rows = (box.top - from.top) * direction;
      // The nearest row first, then the nearest column in it.
      return rows < from.height / 2 ? Infinity : rows * 1000 + Math.abs(box.left - from.left);
    };
    const [nearest] = buttons.map((button) => ({ button, away: distance(button) })).sort((a, b) => a.away - b.away);
    if (nearest.away < Infinity) target = nearest.button;
  } else return;

  event.preventDefault();
  target?.focus();
}
