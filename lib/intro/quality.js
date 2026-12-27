// Slow devices trade quality for smooth movement, one step at a time. Softness
// and motion go first, then some sharpness, and the glow only after that.
// `lens` is the level in lens.js, and `detail` scales the resolution.
export const STEPS = [
  { lens: 2, detail: 1 },
  { lens: 1, detail: 1 },
  { lens: 1, detail: 0.87 },
  { lens: 1, detail: 0.76 },
  { lens: 0, detail: 0.76 },
  { lens: 0, detail: 0.66 },
  { lens: 0, detail: 0.57 },
];

const FRAMES = 40,
  SMOOTH = 23, // Milliseconds between frames, a little more than at 60 per second
  GAIN = 0.92; // A pace has to be this much better to count as an improvement

// A display can be the limit instead of the scene. A phone which saves power
// shows 30 frames per second however simple they are. So this goes down until
// the movement is smooth, and if that never happens, it goes back up to the
// first step which was as fast as any other.
export function governor(start = 0) {
  let step = start,
    gaps = [],
    fresh = true,
    tried = [], // The pace at every step of the current search
    limit = 0, // The pace which no step could improve
    usual = 0;
  return {
    get step() {
      return step;
    },
    // The usual time between frames, in milliseconds.
    get pace() {
      return usual;
    },
    // Forget unfinished measurements, for example after a pause.
    pause() {
      gaps = [];
      fresh = true;
    },
    // Takes the milliseconds since the last frame. Returns true when the step
    // changes. While chapters are built, only a very slow pace counts.
    frame(gap, busy) {
      if (gap > 750) {
        this.pause();
        return false;
      }
      if (gaps.push(gap) < FRAMES) return false;
      // The first frames after a change also pay for the change itself.
      const steady = fresh ? gaps.slice(8) : gaps;
      const pace = steady.sort((a, b) => a - b)[steady.length >> 1];
      gaps = [];
      fresh = false;
      usual = pace;
      if (pace <= (busy ? 30 : SMOOTH)) {
        if (!busy) tried = [];
        limit = 0;
        return false;
      }
      if (limit && pace < limit * 1.3) return false;
      limit = 0;
      tried[step] = pace;
      let next = step + 1;
      if (next === STEPS.length) {
        const best = Math.min(...tried.filter(Boolean));
        next = tried.findIndex((value) => value * GAIN <= best);
        limit = best / GAIN;
        tried = [];
      }
      if (next === step) return false;
      step = next;
      fresh = true;
      return true;
    },
  };
}
