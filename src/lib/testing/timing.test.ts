// SPDX-License-Identifier: AGPL-3.0-only
import { afterEach, describe, expect, it, vi } from 'vitest';
import { growthRatio } from './timing';

/** Replaces performance.now with a clock that only the measured functions advance. */
function fakeClock() {
  let clock = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  return { advance: (ms: number) => (clock += ms) };
}

describe('growthRatio', () => {
  afterEach(() => vi.restoreAllMocks());

  it('does not fail on one load spike that hits every run of the large input', () => {
    const clock = fakeClock();
    let bigCalls = 0;
    const run = (n: number) => () => {
      if (n === 2000) {
        bigCalls++;
        // The first attempt (warm-up plus 5 timed runs) is 9x, as under CI load; later ones 3x.
        clock.advance(bigCalls <= 6 ? 36 : 12);
      } else clock.advance(4);
    };
    expect(growthRatio(run, 500)).toBeLessThan(8);
  });

  it('still reports code that is quadratic in every attempt', () => {
    const clock = fakeClock();
    const run = (n: number) => () => clock.advance(n === 2000 ? 64 : 4);
    expect(growthRatio(run, 500)).toBeGreaterThanOrEqual(8);
  });
});
