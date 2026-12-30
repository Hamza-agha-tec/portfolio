// The one place where the parts of the page say what can be heard. `useSound.js` listens here
// while the sound is on. Nobody listens otherwise, and then nothing happens.
const ears = new Set();
export const noise = (name, note = 0, pan = 0) => ears.forEach((ear) => ear(name, note, pan));
export function hear(ear) {
  ears.add(ear);
  return () => ears.delete(ear);
}
