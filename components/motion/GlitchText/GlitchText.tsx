import { cellRevealHash01 } from "@/components/Preloader/ascii";
import { GLYPH_GLITCH_THRESHOLD_MAX } from "@/lib/glyphGlitch";
import styles from "./GlitchText.module.scss";

/** Button text split into glyphs that the button's field glitches on and off (see `BookingButtonAscii`'s
    `glitch`). The button carries the accessible name, so the glyphs are hidden from assistive tech. */
export function GlitchText({ text, seed, className }: { text: string; seed: number; className: string }) {
  return (
    <span className={className} aria-hidden="true">
      {Array.from(text, (char, index) =>
        char === " " ? (
          " "
        ) : (
          <span
            key={index}
            className={styles.glitchChar}
            data-glitch-at={(cellRevealHash01(index, seed) * GLYPH_GLITCH_THRESHOLD_MAX).toFixed(3)}
            data-glitch-phase={cellRevealHash01(index, seed + 1) < 0.5 ? 0 : 1}
          >
            {char}
          </span>
        ),
      )}
    </span>
  );
}
