import { getStatistics } from '../compare/helper.js';

// The last 4 tests (about a day at 4 tests a day) against the 28 before
// (about a week). Single runs of one test share the network and the
// server, so on live data the test median is the unit that is compared.
export const CURRENT_TESTS = 4;
export const BASELINE_TESTS = 28;
export const P_VALUE = 0.01;

// The history keeps more than the windows, so the Trend tab can show if
// a new level is one the page had before
export const HISTORY_DAYS = 14;
const DAY = 24 * 60 * 60 * 1000;

export function addTest(history, timestamp, values, resultUrl) {
  const tests = [
    ...history.tests,
    { timestamp, values, ...(resultUrl && { resultUrl }) }
  ];
  const oldest = new Date(timestamp).getTime() - HISTORY_DAYS * DAY;
  const recent = tests.filter(
    test => new Date(test.timestamp).getTime() >= oldest
  );
  return {
    tests:
      recent.length >= BASELINE_TESTS + CURRENT_TESTS
        ? recent
        : tests.slice(-(BASELINE_TESTS + CURRENT_TESTS))
  };
}

/**
 * Split the history of one metric into the baseline and the current
 * window. Returns undefined until there are enough tests.
 */
export function getWindows(history, metric) {
  const values = history.tests
    .map(test => test.values[metric])
    .filter(value => value !== undefined);
  if (values.length < BASELINE_TESTS + CURRENT_TESTS) {
    return;
  }
  const last = values.slice(-(BASELINE_TESTS + CURRENT_TESTS));
  return {
    baseline: last.slice(0, BASELINE_TESTS),
    current: last.slice(BASELINE_TESTS)
  };
}

/**
 * A metric is slower when the rank test is clear AND the change is big
 * enough to matter. Without the minimum change, tiny but real changes
 * (a few ms in a replay setup) would alert all the time.
 */
export function getVerdict(
  baseline,
  current,
  pValue,
  minChangePercent,
  minChangeValue
) {
  const baselineMedian = getStatistics(baseline).median();
  const currentMedian = getStatistics(current).median();
  const change = currentMedian - baselineMedian;
  const limit =
    baselineMedian +
    Math.max((baselineMedian * minChangePercent) / 100, minChangeValue);
  // statistical.py gives a text, not a p-value, when the two windows have
  // the same values (a page that never changes size). They cannot differ.
  const p = typeof pValue === 'number' ? pValue : 1;
  const isSlower = p < P_VALUE && currentMedian >= limit;
  return {
    isSlower: isSlower ? 1 : 0,
    change: baselineMedian > 0 ? (change / baselineMedian) * 100 : 0,
    pValue: p,
    baselineMedian,
    currentMedian,
    limit
  };
}
