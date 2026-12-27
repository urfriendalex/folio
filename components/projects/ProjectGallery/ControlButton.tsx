import type { ReactNode } from "react";
import styles from "./ProjectGallery.module.scss";

type ControlButtonProps = {
  label: string;
  /** Which way the glyph leans under the pointer. Words stay put. */
  motion?: "up" | "down" | "grow" | "shrink";
  /** An item is open, so the controls are on screen. */
  open: boolean;
  /**
   * Nothing left to do: the last item, or zoomed all the way. Said with `aria-disabled` rather than
   * `disabled`, which would drop keyboard focus the moment the button had done its last step.
   */
  spent?: boolean;
  className?: string;
  onClick: () => void;
  children: ReactNode;
};

export function ControlButton({ label, motion, open, spent = false, className, onClick, children }: ControlButtonProps) {
  return (
    <button
      type="button"
      className={className ? `${styles.controlButton} ${className}` : styles.controlButton}
      data-motion={motion}
      disabled={!open}
      aria-disabled={spent || undefined}
      aria-label={label}
      onClick={spent ? undefined : onClick}
    >
      <span className={styles.controlGlass} aria-hidden="true" />
      <span className={styles.controlGlyph} aria-hidden="true">
        {children}
      </span>
    </button>
  );
}
