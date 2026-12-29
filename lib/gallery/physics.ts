/**
 * Small, frame-rate independent motion helpers for the gallery. Everything is solved exactly for the
 * elapsed time, so the same gesture lands the same way at 120, 60 or (Low Power Mode) 30 frames.
 */
export type Spring = { x: number; v: number };

export function spring(x = 0): Spring {
  return { x, v: 0 };
}

/** Advances a critically damped spring by `dt` seconds. Returns true while it is still moving. */
export function stepSpring(s: Spring, target: number, omega: number, dt: number, epsilon = 0.0005) {
  const offset = s.x - target;
  if (Math.abs(offset) < epsilon && Math.abs(s.v) < epsilon * omega) {
    s.x = target;
    s.v = 0;
    return false;
  }
  const c = (s.v + omega * offset) * dt;
  const decay = Math.exp(-omega * dt);
  s.x = target + (offset + c) * decay;
  s.v = (s.v - omega * c) * decay;
  return true;
}

export function snapSpring(s: Spring, target: number) {
  s.x = target;
  s.v = 0;
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

const RUBBER = 0.55;

/** Resistance past an edge: follows the finger at first, then less and less, never past `size`. */
export function rubber(distance: number, size: number) {
  const d = Math.abs(distance);
  return Math.sign(distance) * ((RUBBER * d * size) / (size + RUBBER * d));
}

/** The finger distance that `rubber` turned into `shown`, so a moving edge can be caught mid-bounce. */
export function unrubber(shown: number, size: number) {
  const d = Math.min(Math.abs(shown), size * 0.95);
  return Math.sign(shown) * ((d * size) / (RUBBER * (size - d)));
}

/** Going back by less than this is the finger rolling as it lifts, not a turn. */
const TURN_PX = 10;

/** Keeps the last tenth of a second of a gesture and reports how fast it was going when it ended. */
export class VelocityTracker {
  private samples: { t: number; x: number; y: number }[] = [];

  reset() {
    this.samples = [];
  }

  /** Adds a movement (not a position), so fingers joining or leaving never read as speed. */
  add(dx: number, dy: number, t: number) {
    const last = this.samples[this.samples.length - 1];
    this.samples.push({ t, x: (last?.x ?? 0) + dx, y: (last?.y ?? 0) + dy });
    while (this.samples.length > 2 && t - this.samples[0].t > 100) this.samples.shift();
  }

  /** Pixels per second; zero when the finger rested before lifting. */
  read(now: number) {
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    if (!first || !last || now - last.t > 70 || last.t - first.t < 8) return { x: 0, y: 0 };
    return { x: this.along("x"), y: this.along("y") };
  }

  /** Counts from the last turn: a finger on its way back must not read as still going the old way. */
  private along(axis: "x" | "y") {
    const last = this.samples[this.samples.length - 1];
    let from = this.samples[0];
    let low = from;
    let high = from;
    for (const sample of this.samples) {
      if (sample[axis] <= low[axis]) low = sample;
      if (sample[axis] >= high[axis]) high = sample;
    }
    const turn = low.t > high.t ? low : high;
    if (Math.abs(last[axis] - turn[axis]) >= TURN_PX) from = turn;
    return ((last[axis] - from[axis]) * 1000) / Math.max(8, last.t - from.t);
  }
}
