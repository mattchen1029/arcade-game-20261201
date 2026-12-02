// A small seeded random number generator (mulberry32): the same seed gives the same game,
// which is what makes the screenshot scenes repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random integer from 0 to `max - 1`, from the same generator. */
export function randomInt(random, max) {
  return Math.floor(random() * max);
}

/** Pick one entry of `list`, uniformly, from the same generator. */
export function randomPick(random, list) {
  return list[randomInt(random, list.length)];
}
