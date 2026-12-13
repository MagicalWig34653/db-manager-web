// SPDX-License-Identifier: AGPL-3.0-only
// Runtime guards in tests compare timings taken on the same machine instead of a fixed wall-clock
// limit: fixed limits flaked on loaded CI runners (docs/entscheidungen.md, 2026-12-04).

const timed = (fn: () => unknown) => {
  const started = performance.now();
  fn();
  return performance.now() - started;
};

/**
 * Fastest `fn` divided by fastest `baseline`. Both are warmed up once and then timed alternately,
 * so JIT tier-up and load spikes hit both sides alike. The baseline is floored at 1 ms (timer noise).
 */
function ratio(fn: () => unknown, baseline: () => unknown, runs: number): number {
  fn();
  baseline();
  let best = Infinity;
  let base = Infinity;
  for (let i = 0; i < runs; i++) {
    best = Math.min(best, timed(fn));
    base = Math.min(base, timed(baseline));
  }
  return best / Math.max(base, 1);
}

/**
 * How many times slower `fn` is than `baseline` (typically a harmless input of the same length).
 * Catches inputs that hit a slow path; cannot see code that is slow for every input.
 * Lower `runs` for large inputs to keep the suite fast.
 */
export function costRatio(fn: () => unknown, baseline: () => unknown, runs = 5): number {
  return ratio(fn, baseline, runs);
}

/**
 * Time for 4n divided by time for n. Linear code gives about 4, quadratic about 16; assert < 8.
 * Catches code that is super-linear for every input. Choose n so that the n run takes a few ms.
 * A load spike can hit all runs of the large input (8.1 on a busy CI runner, 2-3 normally), so a ratio of
 * `limit` or more is measured again, up to `attempts` times, and the lowest ratio counts. Quadratic code
 * stays at about 16 in every attempt.
 */
export function growthRatio(
  run: (n: number) => () => unknown,
  n: number,
  runs = 5,
  limit = 8,
  attempts = 3,
): number {
  let lowest = Infinity;
  for (let attempt = 0; attempt < attempts && lowest >= limit; attempt++) {
    lowest = Math.min(lowest, ratio(run(4 * n), run(n), runs));
  }
  return lowest;
}
