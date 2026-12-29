/** Fingers put down on a trackpad stop its momentum at once, and take a moment before they move. */
const PAUSE_MS = 60;
/** Of the way the momentum would have gone in that time: this much, and the page was busy, not the fingers. */
const LATE = 0.5;
/** No page is busy for longer than that: whatever the movement, it is a new one. */
const LATE_MAX_MS = 200;
/** Movement the other way that is more than a finger rolling off the trackpad. */
const TURN_PX = 5;
/** Speeds are read over this long: near its end, a swipe comes in steps of one or two pixels. */
const WINDOW_MS = 50;
/** Of its top speed: below this, a swipe is over its peak and from there on can only fade. */
const FADING = 0.7;
/** How much faster than at its slowest, in px per ms, says that this is no longer the same swipe. */
const RISE = 1.4;
const RISE_MIN = 0.1;
/** A mouse wheel turns in even notches, at least this big. Turned on and on, it counts as one swipe each time: */
const NOTCH_PX = 90;
const NOTCH_IDLE_MS = 130;
const NOTCH_REPEAT_MS = 420;

/**
 * Tells where one trackpad swipe ends and the next begins. The browser does not say: after the fingers have
 * lifted, macOS keeps sending the same wheel events for a second or more. That momentum only ever fades and
 * never turns, so a pause, a change of direction or a speed that rises again means new fingers.
 */
export class SwipeReader {
  private time = -Infinity;
  private speed = 0;
  /** The latest movements, each with the time it took: a busy page gets several frames' worth as one. */
  private recent: { from: number; to: number; size: number }[] = [];
  private peak = 0;
  private slowest = Infinity;
  private heading = { x: 0, y: 0 };
  private against = 0;
  private began = -Infinity;
  private last = 0;

  /** Takes the next movement, with the time of its event. True when a new swipe begins with it. */
  read(dx: number, dy: number, time: number) {
    const size = Math.hypot(dx, dy);
    const gap = time - this.time;
    const late = gap < LATE_MAX_MS && size > this.speed * gap * LATE;
    const paused = gap > PAUSE_MS && !late;
    if (paused) this.recent = [];
    this.recent.push({ from: paused ? time : this.time, to: time, size });
    this.time = time;
    while (this.recent.length > 1 && this.recent[0].to <= time - WINDOW_MS) this.recent.shift();
    const moved = this.recent.reduce((sum, move) => sum + move.size, 0);
    this.speed = moved / Math.max(WINDOW_MS, time - this.recent[0].from);

    const notch = Math.abs(dy) >= NOTCH_PX && dy === this.last;
    this.last = dy;
    if (notch) return gap > NOTCH_IDLE_MS || time - this.began > NOTCH_REPEAT_MS ? this.begin(dx, dy) : false;
    if (paused) return this.begin(dx, dy);

    const turned = dx * this.heading.x + dy * this.heading.y < 0;
    this.against = turned ? this.against + size : 0;
    if (this.against >= TURN_PX) {
      this.recent = this.recent.slice(-1);
      return this.begin(dx, dy);
    }
    if (turned) return false;

    this.peak = Math.max(this.peak, this.speed);
    if (this.speed < this.peak * FADING) this.slowest = Math.min(this.slowest, this.speed);
    if (this.speed > this.slowest * RISE + RISE_MIN) return this.begin(dx, dy);
    return false;
  }

  /** Whatever comes next is a new swipe. */
  reset() {
    this.time = -Infinity;
    this.speed = 0;
  }

  private begin(dx: number, dy: number) {
    this.began = this.time;
    this.peak = 0;
    this.slowest = Infinity;
    this.heading = { x: dx, y: dy };
    this.against = 0;
    return true;
  }
}
