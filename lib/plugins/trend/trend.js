import { getStatistics } from '../compare/helper.js';

// The last 4 tests (about a day at 4 tests a day) against the 28 before
// (about a week). Single runs of one test share the network and the
// server, so on live data the test median is the unit that is compared.
export const CURRENT_TESTS = 4;
export const BASELINE_TESTS = 28;
// A page that is tested more often compares the last day with the week
// before, so the windows do not depend on how often the page is tested
const CURRENT_DAYS = 1;
const BASELINE_DAYS = 7;
export const P_VALUE = 0.01;

// The history keeps more than the windows, so the Trend tab can show if
// a new level is one the page had before
export const HISTORY_DAYS = 14;
const DAY = 24 * 60 * 60 * 1000;

export function addTest(history, timestamp, values, resultUrl, causes, setup) {
  const tests = [
    ...history.tests,
    {
      timestamp,
      values,
      ...(resultUrl && { resultUrl }),
      ...(causes && { causes }),
      ...(setup && { setup })
    }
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

const since = (times, from) => times.filter(time => time > from).length;

/**
 * How many of the last tests are in the current window and how many before
 * them are in the baseline: the tests of the last day and of the week
 * before, but at least 4 and 28. Returns undefined until there are enough
 * tests.
 */
export function getWindowSizes(timestamps) {
  if (timestamps.length < BASELINE_TESTS + CURRENT_TESTS) {
    return;
  }
  const times = timestamps.map(timestamp => new Date(timestamp).getTime());
  const current = Math.max(
    CURRENT_TESTS,
    Math.min(
      since(times, times.at(-1) - CURRENT_DAYS * DAY),
      times.length - BASELINE_TESTS
    )
  );
  const baseline = Math.max(
    BASELINE_TESTS,
    since(times, times.at(-1) - (CURRENT_DAYS + BASELINE_DAYS) * DAY) - current
  );
  return { current, baseline };
}

/**
 * Split the history of one metric into the baseline and the current
 * window. Returns undefined until there are enough tests.
 */
export function getWindows(history, metric) {
  const tests = history.tests.filter(test => test.values[metric] !== undefined);
  const sizes = getWindowSizes(tests.map(test => test.timestamp));
  if (!sizes) {
    return;
  }
  const values = tests.map(test => test.values[metric]);
  return {
    baseline: values.slice(-(sizes.baseline + sizes.current), -sizes.current),
    current: values.slice(-sizes.current)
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

// What can explain a change in a followed metric. Each test saves these
// medians, and when a metric gets slower, the trend tests them with the
// same windows. A cause is a fact that changed at the same time, not a
// proof.
const CAUSES = {
  'googleWebVitals.ttfb': 'TTFB',
  'renderBlocking.recalculateStyle.beforeFCP.count':
    'Style recalculations before FCP',
  'renderBlocking.recalculateStyle.beforeFCP.elements':
    'Elements restyled before FCP',
  'renderBlocking.recalculateStyle.beforeFCP.durationInMillis':
    'Style recalculation time before FCP',
  'renderBlocking.recalculateStyle.beforeLCP.count':
    'Style recalculations before LCP',
  'renderBlocking.recalculateStyle.beforeLCP.elements':
    'Elements restyled before LCP',
  'renderBlocking.recalculateStyle.beforeLCP.durationInMillis':
    'Style recalculation time before LCP',
  'cpu.longTasks.beforeFirstContentfulPaint.tasks': 'Long tasks before FCP',
  'cpu.longTasks.beforeFirstContentfulPaint.totalDuration':
    'Long task time before FCP',
  'cpu.longTasks.beforeLargestContentfulPaint.totalDuration':
    'Long task time before LCP',
  'cpu.categories.parseHTML': 'CPU time parsing HTML and CSS',
  'cpu.categories.styleLayout': 'CPU time for style and layout',
  'cpu.categories.paintCompositeRender': 'CPU time for paint and composite',
  'cpu.categories.scriptParseCompile':
    'CPU time parsing and compiling JavaScript',
  'cpu.categories.scriptEvaluation': 'CPU time running JavaScript',
  'cpu.categories.garbageCollection': 'CPU time for garbage collection',
  'geckoPerfStats.Styling': 'Firefox styling time',
  'geckoPerfStats.Reflowing': 'Firefox reflow time',
  'geckoPerfStats.FrameBuilding': 'Firefox frame building time',
  'geckoPerfStats.DisplayListBuilding': 'Firefox display list time',
  'geckoPerfStats.Rasterizing': 'Firefox rasterizing time',
  'geckoPerfStats.Compositing': 'Firefox compositing time',
  'geckoPerfStats.MinorGC': 'Firefox minor GC time',
  'geckoPerfStats.MajorGC': 'Firefox major GC time'
};
const CONTENT_TYPES = ['html', 'css', 'javascript', 'font', 'image'];
const PARTIES = { firstParty: 'First-party', thirdParty: 'Third-party' };
const TYPE_NAMES = { css: 'CSS', javascript: 'JavaScript' };
// A page can have many user timings. Keep the history small.
const MAX_USER_TIMINGS = 10;
const USER_TIMINGS = {
  marks: 'User timing mark',
  measures: 'User timing measure'
};

// The parts of the test that the trend can see, so the Trend tab can tell
// what it could not check
export const CAUSE_GROUPS = {
  'style recalculation (Chrome with --cpu)': ['renderBlocking.'],
  'CPU time (Chrome with --cpu, Firefox with --browsertime.firefox.perfStats)':
    ['cpu.categories.', 'geckoPerfStats.'],
  'long tasks (Chrome)': ['cpu.longTasks.']
};

function medianOf(statistics, path) {
  let value = statistics;
  for (const key of path.split('.')) {
    value = value?.[key];
  }
  return Number.isFinite(value?.median) ? value.median : undefined;
}

export function getCauses(statistics = {}, pagexrayStatistics) {
  const causes = {};
  for (const path of Object.keys(CAUSES)) {
    const value = medianOf(statistics, path);
    if (value !== undefined) {
      causes[path] = value;
    }
  }
  // The names of user timings can have dots, so do not read them as a path
  for (const kind of Object.keys(USER_TIMINGS)) {
    const timings = statistics.timings?.userTimings?.[kind] ?? {};
    const names = Object.keys(timings)
      .filter(name => Number.isFinite(timings[name]?.median))
      .toSorted()
      .slice(0, MAX_USER_TIMINGS);
    for (const name of names) {
      causes[`userTimings.${kind}.${name}`] = timings[name].median;
    }
  }
  if (pagexrayStatistics?.requests !== undefined) {
    for (const party of Object.keys(PARTIES)) {
      const requests = medianOf(pagexrayStatistics, `${party}.requests`);
      if (requests !== undefined) {
        causes[`pagexray.${party}.requests`] = requests;
      }
      for (const type of CONTENT_TYPES) {
        const path = `${party}.contentTypes.${type}.transferSize`;
        causes[`pagexray.${path}`] = medianOf(pagexrayStatistics, path) ?? 0;
      }
    }
  }
  return causes;
}

export function getCauseLabel(cause) {
  if (CAUSES[cause]) {
    return CAUSES[cause];
  }
  for (const [kind, label] of Object.entries(USER_TIMINGS)) {
    const prefix = `userTimings.${kind}.`;
    if (cause.startsWith(prefix)) {
      return `${label} ${cause.slice(prefix.length)}`;
    }
  }
  const [, party, ...rest] = cause.split('.');
  return rest[0] === 'requests'
    ? `${PARTIES[party]} requests`
    : `${PARTIES[party]} ${TYPE_NAMES[rest[1]] ?? rest[1]} transfer size`;
}

export function getCauseUnit(cause) {
  if (cause.endsWith('transferSize')) {
    return 'bytes';
  }
  return /(\.count|\.elements|\.tasks|\.requests)$/.test(cause)
    ? 'count'
    : 'ms';
}

/**
 * The same windows as getWindows, for one cause
 */
export function getCauseWindows(history, cause) {
  return getWindows(
    {
      tests: history.tests.map(test => ({
        timestamp: test.timestamp,
        values: { [cause]: test.causes?.[cause] }
      }))
    },
    cause
  );
}

/**
 * A new browser, sitespeed.io or connectivity in the last tests. It
 * explains a change better than any metric.
 */
export function getSetupChanges(history) {
  const sizes = getWindowSizes(history.tests.map(test => test.timestamp));
  if (!sizes) {
    return [];
  }
  const baseline = history.tests.slice(
    -(sizes.baseline + sizes.current),
    -sizes.current
  );
  const current = history.tests.slice(-sizes.current);
  const changes = [];
  const fields = new Set(
    current.flatMap(test => Object.keys(test.setup ?? {}))
  );
  for (const field of fields) {
    const before = baseline.map(test => test.setup?.[field]).filter(Boolean);
    const after = current
      .map(test => test.setup?.[field])
      .find(value => value && !before.includes(value));
    if (before.length > 0 && after) {
      changes.push({ field, from: before.at(-1), to: after });
    }
  }
  return changes;
}

export function getUnseenCauses(causes) {
  return Object.entries(CAUSE_GROUPS)
    .filter(
      ([, prefixes]) =>
        !Object.keys(causes).some(cause =>
          prefixes.some(prefix => cause.startsWith(prefix))
        )
    )
    .map(([name]) => name);
}
