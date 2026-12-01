/**
 * A small seeded pseudo-random number generator for the fake backend. The same
 * seed gives the same sequence, so a test can expect a fixed result.
 *
 * The package root does not export this module.
 */

/** A function that returns a number from 0 (included) to 1 (excluded). */
export type Random = () => number;

/**
 * Make a mulberry32 generator from a 32-bit seed.
 *
 * Mulberry32 is fast and small. It is not safe for cryptography. The fake
 * backend uses it only for latency and simulated errors.
 */
export function mulberry32(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
