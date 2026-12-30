import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import test from 'ava';
import pug from 'pug';

import TrendPlugin from '../lib/plugins/trend/index.js';
import { GraphiteDataGenerator } from '../lib/plugins/graphite/data-generator.js';
import * as filterRegistry from '../lib/support/filterRegistry.js';
import * as helpers from '../lib/support/helpers/index.js';
import { get } from '../lib/support/objectPath.js';
import {
  addTest,
  getWindows,
  getVerdict,
  getCauses,
  getCauseLabel,
  getCauseUnit,
  getCauseWindows,
  getSetupChanges,
  getUnseenCauses,
  getWindowSizes,
  BASELINE_TESTS,
  CURRENT_TESTS
} from '../lib/plugins/trend/trend.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
// The tests run at the same time and share process.env, so set the fake
// Python once. CI has no scipy.
process.env.PYTHON = path.join(__dirname, 'data', 'compare', 'fakePython.mjs');

const LCP = 'googleWebVitals.largestContentfulPaint';

function historyOf(values) {
  let history = { tests: [] };
  for (const [index, value] of values.entries()) {
    history = addTest(history, index, { [LCP]: value });
  }
  return history;
}

function historyEvery(hours, count) {
  let history = { tests: [] };
  for (let index = 0; index < count; index++) {
    const timestamp = new Date(
      Date.UTC(2026, 10, 1) + index * hours * 3_600_000
    );
    history = addTest(history, timestamp.toISOString(), { [LCP]: index });
  }
  return history;
}

test('The history keeps the tests of the last two weeks', t => {
  // A test every 6 hours for 25 days
  const history = historyEvery(6, 100);
  t.is(history.tests.length, 14 * 4 + 1);
  t.is(history.tests.at(-1).values[LCP], 99);
});

test('The history keeps the tests the windows need', t => {
  // One test a day gives 15 tests in two weeks
  const history = historyEvery(24, 50);
  t.is(history.tests.length, BASELINE_TESTS + CURRENT_TESTS);
  t.is(history.tests.at(-1).values[LCP], 49);
});

test('No windows until there are enough tests', t => {
  t.is(getWindows(historyOf([1000, 1000, 1000]), LCP), undefined);
});

test('The current window is the last tests', t => {
  const values = [
    ...Array.from({ length: BASELINE_TESTS }).fill(1000),
    ...Array.from({ length: CURRENT_TESTS }).fill(1200)
  ];
  const windows = getWindows(historyOf(values), LCP);
  t.is(windows.baseline.length, BASELINE_TESTS);
  t.deepEqual(windows.current, [1200, 1200, 1200, 1200]);
});

test('A page tested every 2 hours compares the last day with the week before', t => {
  const history = historyEvery(2, 14 * 12);
  const sizes = getWindowSizes(history.tests.map(test => test.timestamp));
  t.deepEqual(sizes, { current: 12, baseline: 84 });
  const windows = getWindows(history, LCP);
  t.is(windows.current.length, 12);
  t.is(windows.baseline.length, 84);
  t.is(windows.current.at(-1), 14 * 12 - 1);
});

test('A page tested once a day compares the last 4 tests with the 28 before', t => {
  const history = historyEvery(24, 40);
  t.deepEqual(getWindowSizes(history.tests.map(test => test.timestamp)), {
    current: CURRENT_TESTS,
    baseline: BASELINE_TESTS
  });
});

test('The first windows of a page tested often are 4 and 28 tests', t => {
  // 32 tests in less than 3 days
  const history = historyEvery(2, 32);
  t.deepEqual(getWindowSizes(history.tests.map(test => test.timestamp)), {
    current: CURRENT_TESTS,
    baseline: BASELINE_TESTS
  });
});

test('A clear and big enough change is slower', t => {
  const verdict = getVerdict([1000, 1000, 1000], [1200, 1200], 0.001, 10, 100);
  t.is(verdict.isSlower, 1);
  t.is(verdict.change, 20);
});

test('A clear but too small change is not slower', t => {
  // 5% and 50 ms is below the default 10% and 100 ms
  t.is(getVerdict([1000, 1000], [1050, 1050], 0.001, 10, 100).isSlower, 0);
});

test('Windows with the same values get p 1, not the text', t => {
  const verdict = getVerdict(
    [525_086, 525_086],
    [525_086, 525_086],
    'Datasets are identical',
    10,
    100
  );
  t.is(verdict.pValue, 1);
  t.is(verdict.isSlower, 0);
});

test('A big change that is not clear is not slower', t => {
  t.is(getVerdict([1000, 1000], [1200, 1200], 0.2, 10, 100).isSlower, 0);
});

test('Graphite gets isSlower and change for each page', t => {
  const options = {
    browser: 'chrome',
    slug: 'firstViewDocker',
    browsertime: { connectivity: { profile: '4g' } },
    graphite: { addSlugToKey: true },
    trend: { metrics: [LCP] }
  };
  const context = {
    messageMaker: () => ({ make: () => {} }),
    getLogger: () => {},
    filterRegistry
  };
  const plugin = new TrendPlugin(options, context, {
    postMessage: async () => {}
  });
  plugin.open(context, options);
  const message = filterRegistry.filterMessage({
    type: 'trend.pageSummary',
    url: 'https://en.wikipedia.org/wiki/Sweden',
    group: 'en.wikipedia.org',
    data: {
      metrics: {
        googleWebVitals: {
          largestContentfulPaint: {
            isSlower: 1,
            change: 21,
            pValue: 0.0001,
            baselineMedian: 1200,
            currentMedian: 1452
          }
        }
      }
    }
  });
  const lines = new GraphiteDataGenerator(
    'sitespeed_io.desktop',
    false,
    options
  ).dataFromMessage(message, new Date(0), {});
  const prefix =
    'sitespeed_io.desktop.firstViewDocker.pageSummary.en_wikipedia_org._wiki_Sweden.chrome.4g.trend.metrics.googleWebVitals.largestContentfulPaint';
  t.deepEqual(lines, [`${prefix}.isSlower 1 0`, `${prefix}.change 21 0`]);
});

test('A test without the followed metrics is not saved', async t => {
  // For example Safari before it reported googleWebVitals
  const folder = mkdtempSync(path.join(tmpdir(), 'trend-'));
  const options = {
    browser: 'safari',
    browsertime: { connectivity: {} },
    trend: { path: folder, metrics: [LCP] }
  };
  const context = {
    messageMaker: () => ({ make: () => {} }),
    getLogger: () => {},
    filterRegistry: { registerFilterForType: () => {} }
  };
  const plugin = new TrendPlugin(options, context, {
    postMessage: async () => {}
  });
  await plugin.open(context, options);
  await plugin.processMessage({
    type: 'browsertime.pageSummary',
    url: 'https://www.sitespeed.io/',
    group: 'www.sitespeed.io',
    data: { info: { timestamp: 0 }, statistics: { timings: {} } }
  });
  await plugin.processMessage({ type: 'sitespeedio.summarize' });
  t.false(existsSync(path.join(folder, 'www.sitespeed.io-safari-trend.json')));
});

test('Without --trend.path the history goes to --compare.baselinePath', async t => {
  const folder = mkdtempSync(path.join(tmpdir(), 'trend-'));
  const options = {
    browser: 'chrome',
    browsertime: { connectivity: {} },
    compare: { baselinePath: folder },
    trend: { metrics: [LCP], minChangePercent: 10, minChangeValue: 100 }
  };
  const context = {
    messageMaker: () => ({ make: () => {} }),
    getLogger: () => {},
    filterRegistry: { registerFilterForType: () => {} }
  };
  const plugin = new TrendPlugin(options, context, {
    postMessage: async () => {}
  });
  await plugin.open(context, options);
  await plugin.processMessage({
    type: 'browsertime.pageSummary',
    url: 'https://www.sitespeed.io/',
    group: 'www.sitespeed.io',
    data: {
      info: { timestamp: 0 },
      statistics: {
        googleWebVitals: { largestContentfulPaint: { median: 1000 } }
      }
    }
  });
  await plugin.processMessage({ type: 'sitespeedio.summarize' });
  const history = JSON.parse(
    readFileSync(path.join(folder, 'www.sitespeed.io-chrome-trend.json'))
  );
  t.is(history.tests.length, 1);
});

test('The plugin saves the history and sends the trend for each page', async t => {
  const folder = mkdtempSync(path.join(tmpdir(), 'trend-'));
  const messages = [];
  const options = {
    browser: 'chrome',
    browsertime: { connectivity: {} },
    trend: {
      path: folder,
      metrics: [LCP],
      minChangePercent: 10,
      minChangeValue: 100
    }
  };
  const context = {
    messageMaker: () => ({ make: (type, data) => ({ type, data }) }),
    getLogger: () => {},
    filterRegistry: { registerFilterForType: () => {} }
  };
  const queue = { postMessage: async message => messages.push(message) };
  for (let index = 0; index < BASELINE_TESTS + CURRENT_TESTS; index++) {
    const plugin = new TrendPlugin(options, context, queue);
    await plugin.open(context, options);
    await plugin.processMessage({
      type: 'browsertime.pageSummary',
      url: 'https://www.sitespeed.io/',
      group: 'www.sitespeed.io',
      data: {
        info: { timestamp: index },
        statistics: {
          googleWebVitals: { largestContentfulPaint: { median: 1000 } }
        }
      }
    });
    await plugin.processMessage({ type: 'sitespeedio.summarize' });
  }

  const history = JSON.parse(
    readFileSync(path.join(folder, 'www.sitespeed.io-chrome-trend.json'))
  );
  t.is(history.tests.length, BASELINE_TESTS + CURRENT_TESTS);
  // A message for every test, so the HTML can show the history, and the
  // verdict from the test that fills the windows
  t.is(messages.length, BASELINE_TESTS + CURRENT_TESTS);
  t.deepEqual(messages[0].data.metrics, {});
  t.is(messages[0].data.tests.length, 1);
  const last = messages.at(-1);
  t.is(last.type, 'trend.pageSummary');
  t.is(last.data.tests.length, BASELINE_TESTS + CURRENT_TESTS);
  t.is(last.data.metrics.googleWebVitals.largestContentfulPaint.isSlower, 0);
});

const CLS = 'googleWebVitals.cumulativeLayoutShift';

async function runTests(browser, metrics, count, pagexray, resultUrls) {
  const folder = mkdtempSync(path.join(tmpdir(), 'trend-'));
  const messages = [];
  const options = {
    browser,
    browsertime: { connectivity: {} },
    trend: {
      path: folder,
      metrics,
      minChangePercent: 10,
      minChangeValue: 100,
      minChangeCLS: 0.01,
      minChangeSize: 10_240
    }
  };
  const context = {
    messageMaker: () => ({ make: (type, data) => ({ type, data }) }),
    getLogger: () => {},
    filterRegistry: { registerFilterForType: () => {} },
    resultUrls
  };
  const queue = { postMessage: async message => messages.push(message) };
  for (let index = 0; index < count; index++) {
    const plugin = new TrendPlugin(options, context, queue);
    await plugin.open(context, options);
    await plugin.processMessage({
      type: 'browsertime.pageSummary',
      url: 'https://www.sitespeed.io/',
      group: 'www.sitespeed.io',
      data: {
        info: { timestamp: index },
        statistics: {
          googleWebVitals: {
            largestContentfulPaint: { median: 1000 },
            cumulativeLayoutShift: { median: 0.05 }
          }
        }
      }
    });
    if (pagexray) {
      await plugin.processMessage({
        type: 'pagexray.pageSummary',
        url: 'https://www.sitespeed.io/',
        data: { statistics: pagexray }
      });
    }
    await plugin.processMessage({ type: 'sitespeedio.summarize' });
  }
  return messages;
}

test('Layout shift alerts from its own minimum change', async t => {
  const messages = await runTests(
    'chrome',
    [LCP, CLS],
    BASELINE_TESTS + CURRENT_TESTS
  );
  const metrics = messages.at(-1).data.metrics.googleWebVitals;
  t.is(metrics.largestContentfulPaint.limit, 1100);
  // The 0.01 minimum is more than 10% of 0.05, and far below 100
  t.is(metrics.cumulativeLayoutShift.limit.toFixed(4), '0.0600');
});

test('Firefox and Safari do not follow layout shift', async t => {
  for (const browser of ['firefox', 'safari']) {
    const messages = await runTests(browser, [LCP, CLS], 1);
    t.deepEqual(messages[0].data.followed, [LCP]);
    t.deepEqual(messages[0].data.missing, []);
  }
  const messages = await runTests('edge', [LCP, CLS], 1);
  t.deepEqual(messages[0].data.followed, [LCP, CLS]);
});

function renderTab(pageSummary) {
  return pug.compileFile(
    path.join(__dirname, '..', 'lib', 'plugins', 'trend', 'pug', 'index.pug')
  )({
    pageInfo: { data: { trend: { pageSummary } } },
    options: { trend: { minChangePercent: 10, minChangeValue: 100 } },
    h: helpers,
    get
  });
}

test('The Trend tab tells which test this is until there are enough', t => {
  const html = renderTab({
    metrics: {},
    tests: [
      { timestamp: '2026-11-20T10:00:00+01:00', values: { [LCP]: 900 } },
      { timestamp: '2026-11-20T16:00:00+01:00', values: { [LCP]: 950 } }
    ],
    missing: [],
    followed: [LCP],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
  t.regex(html, /This is test 2 of the 32 tests that the trend needs/);
  t.regex(html, /starts to compare after 30 more tests/);
  t.regex(html, /The first test in the history is from 2026-11-20 10:00/);
});

test('The Trend tab names the metric that got slower', t => {
  const tests = Array.from({ length: 32 }, (_, index) => ({
    timestamp: `2026-11-${String(10 + Math.floor(index / 4)).padStart(2, '0')}T10:00:00+01:00`,
    values: { [LCP]: index < 28 ? 1000 : 1200 }
  }));
  const html = renderTab({
    metrics: {
      googleWebVitals: {
        largestContentfulPaint: {
          isSlower: 1,
          change: 20,
          pValue: 0.0001,
          baselineMedian: 1000,
          currentMedian: 1200
        }
      }
    },
    tests,
    missing: [],
    followed: [LCP],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
  t.regex(html, /Largest contentful paint got 20% slower/);
  t.regex(html, /cmp-chip--error">slower/);
});

test('Many tests get one dot for a group of tests', t => {
  const tests = Array.from({ length: 168 }, (_, index) => ({
    timestamp: new Date(
      Date.UTC(2026, 10, 1) + index * 7_200_000
    ).toISOString(),
    values: { [LCP]: 1000 + (index % 5) }
  }));
  const html = renderTab({
    metrics: {
      googleWebVitals: {
        largestContentfulPaint: {
          isSlower: 0,
          change: 0,
          pValue: 0.5,
          baselineMedian: 1002,
          currentMedian: 1002,
          limit: 1102
        }
      }
    },
    tests,
    missing: [],
    followed: [LCP],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: 12,
    baselineTests: 84
  });
  const dots = html.match(/class="trend-dot trend-dot--\w+/g);
  t.true(dots.length <= 60);
  // 12 tests in the last day, 3 tests for each dot
  t.is(dots.filter(dot => dot.endsWith('current')).length, 4);
  t.is(dots.filter(dot => dot.endsWith('baseline')).length, 28);
  t.regex(html, /3 tests from 2026-\d\d-\d\d \d\d:\d\d: median/);
  t.regex(html, /The last 12 tests \(from/);
});

test('Tests next to each other on the edge of the chart get one label', t => {
  const tests = Array.from({ length: 20 }, (_, index) => ({
    timestamp: `2026-11-${String(10 + Math.floor(index / 4)).padStart(2, '0')}T10:00:00+01:00`,
    values: { [LCP]: index < 18 ? 1000 + (index % 3) * 10 : 5000 + index }
  }));
  const html = renderTab({
    metrics: {},
    tests,
    missing: [],
    followed: [LCP],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
  const labels = [...html.matchAll(/trend-edge-value">([^<]*)</g)].map(
    match => match[1]
  );
  t.is(html.match(/trend-dot--high/g).length, 2);
  t.deepEqual(labels, ['5.018 s–5.019 s']);
});

test('The verdict has the value where the metric alerts', t => {
  t.is(getVerdict([1000, 1000], [1050, 1050], 0.001, 10, 100).limit, 1100);
  t.is(getVerdict([2000, 2000], [2050, 2050], 0.001, 10, 100).limit, 2200);
});

test('The Trend tab marks a clear change under the limit', t => {
  const tests = Array.from({ length: 32 }, (_, index) => ({
    timestamp: `2026-11-${String(10 + Math.floor(index / 4)).padStart(2, '0')}T10:00:00+01:00`,
    values: { [LCP]: index < 28 ? 1000 : 1050 }
  }));
  const html = renderTab({
    metrics: {
      googleWebVitals: {
        largestContentfulPaint: getVerdict(
          tests.slice(0, 28).map(test => test.values[LCP]),
          tests.slice(28).map(test => test.values[LCP]),
          0.0001,
          10,
          100
        )
      }
    },
    tests,
    missing: [],
    followed: [LCP],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
  t.regex(html, /No metric reached the alert limit/);
  t.regex(
    html,
    /Largest contentful paint changed clearly, but less than the limit/
  );
  t.regex(
    html,
    /cmp-chip--warning" title="The change is real \(p below 0.01\), but smaller than 10% and 100 ms.">slower, under limit/
  );
  t.regex(
    html,
    /Closest to an alert: Largest contentful paint is \+50 ms \(\+5\.0 %\)/
  );
  t.regex(html, /alerts at 1\.100 s/);
});

test('The Trend tab shows the scale and puts a spike on the edge', t => {
  const values = Array.from({ length: 32 }, (_, index) =>
    index === 10 ? 5000 : 1000 + (index % 3) * 20
  );
  const tests = values.map((value, index) => ({
    timestamp: `2026-11-${String(10 + Math.floor(index / 4)).padStart(2, '0')}T10:00:00+01:00`,
    values: { [LCP]: value }
  }));
  const html = renderTab({
    metrics: {
      googleWebVitals: {
        largestContentfulPaint: getVerdict(
          values.slice(0, 28),
          values.slice(28),
          0.5,
          10,
          100
        )
      }
    },
    tests,
    missing: [],
    followed: [LCP],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
  t.regex(html, /trend-scale-value--alert"[^>]*>1\.122 s</);
  t.regex(html, /trend-scale-value--below"[^>]*>1\.020 s</);
  // The spike does not set the scale, so the other tests keep their spread
  t.regex(
    html,
    /trend-dot--high[^>]*top: 0%[^>]*><span class="trend-edge-value">5\.000 s</
  );
  t.is(html.match(/trend-dot--high/g).length, 1);
});

test('The Trend tab tells the layout shift values, not a percent', t => {
  const tests = Array.from({ length: 32 }, (_, index) => ({
    timestamp: `2026-11-${String(10 + Math.floor(index / 4)).padStart(2, '0')}T10:00:00+01:00`,
    values: { [CLS]: index < 28 ? 0.001 : 0.25 }
  }));
  const html = renderTab({
    metrics: {
      googleWebVitals: {
        cumulativeLayoutShift: getVerdict(
          tests.slice(0, 28).map(test => test.values[CLS]),
          tests.slice(28).map(test => test.values[CLS]),
          0.0001,
          10,
          0.01
        )
      }
    },
    tests,
    missing: [],
    followed: [CLS],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
  t.regex(html, /Cumulative layout shift went up from 0.001 to 0.25/);
  t.regex(html, /cmp-chip--error">higher/);
  t.notRegex(html, /24900/);
});

const FIRST_PARTY_JS =
  'pagexray.firstParty.contentTypes.javascript.transferSize';
const THIRD_PARTY_JS =
  'pagexray.thirdParty.contentTypes.javascript.transferSize';
const THIRD_PARTY = 'pagexray.thirdParty.transferSize';

test('The trend follows PageXray sizes', async t => {
  const messages = await runTests(
    'chrome',
    [LCP, FIRST_PARTY_JS, THIRD_PARTY_JS],
    BASELINE_TESTS + CURRENT_TESTS,
    {
      requests: { median: 10 },
      firstParty: {
        contentTypes: { javascript: { transferSize: { median: 300_000 } } }
      },
      thirdParty: {
        contentTypes: { javascript: { transferSize: { median: 0 } } }
      }
    }
  );
  const last = messages.at(-1).data;
  t.is(last.tests.at(-1).values[FIRST_PARTY_JS], 300_000);
  const pagexray = last.metrics.pagexray;
  t.is(pagexray.firstParty.contentTypes.javascript.transferSize.limit, 330_000);
  // 10% of nothing is nothing, so the minimum size decides
  t.is(pagexray.thirdParty.contentTypes.javascript.transferSize.limit, 10_240);
  t.is(last.metrics.googleWebVitals.largestContentfulPaint.limit, 1100);
});

test('A page without third parties has 0 bytes of them', async t => {
  const messages = await runTests('chrome', [THIRD_PARTY], 1, {
    requests: { median: 10 },
    firstParty: { transferSize: { median: 1000 } }
  });
  t.is(messages[0].data.tests[0].values[THIRD_PARTY], 0);
  t.deepEqual(messages[0].data.missing, []);
});

test('Without PageXray the PageXray metrics are missing', async t => {
  const messages = await runTests('chrome', [LCP, THIRD_PARTY], 1);
  t.deepEqual(messages[0].data.missing, [THIRD_PARTY]);
});

test('Graphite gets the PageXray verdicts', t => {
  const options = {
    browser: 'chrome',
    browsertime: { connectivity: { profile: '4g' } },
    trend: { metrics: [THIRD_PARTY_JS] }
  };
  const context = {
    messageMaker: () => ({ make: () => {} }),
    getLogger: () => {},
    filterRegistry
  };
  new TrendPlugin(options, context, {}).open(context, options);
  const message = filterRegistry.filterMessage({
    type: 'trend.pageSummary',
    url: 'https://www.sitespeed.io/',
    group: 'www.sitespeed.io',
    data: {
      metrics: {
        pagexray: {
          transferSize: { isSlower: 0, change: 1, limit: 3 },
          thirdParty: {
            transferSize: { isSlower: 0, change: 2, limit: 3 },
            contentTypes: {
              javascript: {
                transferSize: { isSlower: 1, change: 30, limit: 3 }
              }
            }
          }
        }
      }
    }
  });
  const lines = new GraphiteDataGenerator(
    'sitespeed_io.desktop',
    false,
    options
  ).dataFromMessage(message, new Date(0), {});
  t.deepEqual(
    lines
      .map(line => line.replace(/^.*\.trend\.metrics\.pagexray\./, ''))
      .sort(),
    [
      'thirdParty.contentTypes.javascript.transferSize.change 30 0',
      'thirdParty.contentTypes.javascript.transferSize.isSlower 1 0',
      'thirdParty.transferSize.change 2 0',
      'thirdParty.transferSize.isSlower 0 0',
      'transferSize.change 1 0',
      'transferSize.isSlower 0 0'
    ]
  );
});

test('The Trend tab shows sizes', t => {
  const tests = Array.from({ length: 32 }, (_, index) => ({
    timestamp: `2026-11-${String(10 + Math.floor(index / 4)).padStart(2, '0')}T10:00:00+01:00`,
    values: {
      [THIRD_PARTY_JS]: index < 28 ? 0 : 300_000,
      [FIRST_PARTY_JS]: index < 28 ? 300_000 : 360_000
    }
  }));
  const verdict = metric =>
    getVerdict(
      tests.slice(0, 28).map(test => test.values[metric]),
      tests.slice(28).map(test => test.values[metric]),
      0.0001,
      10,
      10_240
    );
  const html = pug.compileFile(
    path.join(__dirname, '..', 'lib', 'plugins', 'trend', 'pug', 'index.pug')
  )({
    pageInfo: {
      data: {
        trend: {
          pageSummary: {
            metrics: {
              pagexray: {
                firstParty: {
                  contentTypes: {
                    javascript: { transferSize: verdict(FIRST_PARTY_JS) }
                  }
                },
                thirdParty: {
                  contentTypes: {
                    javascript: { transferSize: verdict(THIRD_PARTY_JS) }
                  }
                }
              }
            },
            tests,
            missing: [],
            followed: [FIRST_PARTY_JS, THIRD_PARTY_JS],
            required: BASELINE_TESTS + CURRENT_TESTS,
            currentTests: CURRENT_TESTS
          }
        }
      }
    },
    options: {
      trend: {
        minChangePercent: 10,
        minChangeValue: 100,
        minChangeCLS: 0.01,
        minChangeSize: 10_240
      }
    },
    h: helpers,
    get
  });
  t.regex(html, /First-party JavaScript transfer size got 20% bigger/);
  t.regex(
    html,
    /Third-party JavaScript transfer size went up from 0 b to 293.0 KB/
  );
  t.regex(html, /cmp-chip--error">bigger/);
  t.regex(html, /10.0 KB for sizes/);
});

test('Each test in the history links to its result', async t => {
  const resultUrls = {
    hasBaseUrl: () => true,
    absoluteSummaryPageUrl: (url, alias) =>
      `https://result.example/pages/${alias ?? 'start'}/`
  };
  const messages = await runTests('chrome', [LCP], 1, undefined, resultUrls);
  t.is(
    messages[0].data.tests[0].resultUrl,
    'https://result.example/pages/start/index.html'
  );
  const html = renderTab({
    metrics: {},
    tests: messages[0].data.tests,
    missing: [],
    followed: [LCP],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
  t.regex(
    html,
    /<a class="trend-dot trend-dot--history" href="https:\/\/result.example\/pages\/start\/index.html"/
  );
  t.regex(html, /Click a dot to open that test/);
});

test('Without a result base URL the tests have no link', async t => {
  const messages = await runTests('chrome', [LCP], 1, undefined, {
    hasBaseUrl: () => false
  });
  t.false('resultUrl' in messages[0].data.tests[0]);
});

test('A new metric tells when it starts to compare', t => {
  const tests = Array.from({ length: 32 }, (_, index) => ({
    timestamp: new Date(
      Date.UTC(2026, 10, 1) + index * 6 * 3_600_000
    ).toISOString(),
    values: { [LCP]: 1000, ...(index === 31 && { [CLS]: 0.25 }) }
  }));
  const html = renderTab({
    metrics: {
      googleWebVitals: {
        largestContentfulPaint: getVerdict(
          Array.from({ length: 28 }).fill(1000),
          [1000, 1000, 1000, 1000],
          1,
          10,
          100
        )
      }
    },
    tests,
    missing: [],
    followed: [LCP, CLS],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
  t.regex(html, /No metric got slower/);
  // 31 more tests, 6 hours apart, after 2026-11-08 18:00
  t.regex(html, /compares from about 2026-11-16/);
  t.regex(html, /1 of 32/);
});

test('The Trend tab tells about a slow change the windows do not catch', t => {
  // 4 ms slower for each test: the windows move with the page
  const values = Array.from({ length: 56 }, (_, index) => 1200 + index * 4);
  const tests = values.map((value, index) => ({
    timestamp: new Date(
      Date.UTC(2026, 10, 1) + index * 6 * 3_600_000
    ).toISOString(),
    values: { [LCP]: value }
  }));
  const html = renderTab({
    metrics: {
      googleWebVitals: {
        largestContentfulPaint: getVerdict(
          values.slice(24, 52),
          values.slice(52),
          0.001,
          10,
          100
        )
      }
    },
    tests,
    missing: [],
    followed: [LCP],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
  t.regex(html, /No metric reached the alert limit/);
  t.regex(
    html,
    /Largest contentful paint got 17% slower since 2026-11-01 \(1\.206 s → 1\.414 s\), too slowly for the trend to alert/
  );
  t.regex(html, /All the last 4 tests are above the normal noise/);
  t.regex(
    html,
    /trend-note-creep--slower">Since 2026-11-01: \+208 ms \(\+17 %\)/
  );
});

test('The Trend tab tells when the last tests are in the normal noise', t => {
  const values = Array.from(
    { length: 32 },
    (_, index) => 1000 + (index % 3) * 20
  );
  const tests = values.map((value, index) => ({
    timestamp: new Date(
      Date.UTC(2026, 10, 1) + index * 6 * 3_600_000
    ).toISOString(),
    values: { [LCP]: value }
  }));
  const html = renderTab({
    metrics: {
      googleWebVitals: {
        largestContentfulPaint: getVerdict(
          values.slice(0, 28),
          values.slice(28),
          0.8,
          10,
          100
        )
      }
    },
    tests,
    missing: [],
    followed: [LCP],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
  t.regex(html, /The last 4 tests are in the normal noise/);
  // The history is not longer than the windows, so there is no older test
  t.notRegex(html, /trend-note-creep/);
});

function noiseTab(lastValues, valueOf = index => 1000 + (index % 5) * 10) {
  const values = [
    ...Array.from({ length: 28 }, (_, index) => valueOf(index)),
    ...lastValues
  ];
  return renderTab({
    metrics: {
      googleWebVitals: {
        largestContentfulPaint: getVerdict(
          values.slice(0, 28),
          values.slice(28),
          0.5,
          10,
          100
        )
      }
    },
    tests: values.map((value, index) => ({
      timestamp: new Date(
        Date.UTC(2026, 10, 1) + index * 6 * 3_600_000
      ).toISOString(),
      values: { [LCP]: value }
    })),
    missing: [],
    followed: [LCP],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
}

test('One test outside the normal noise is still noise', t => {
  t.regex(
    noiseTab([1010, 1500, 1020, 1010]),
    /The last 4 tests are in the normal noise/
  );
});

test('Most of the last tests outside the normal noise is told', t => {
  t.regex(
    noiseTab([1500, 1500, 1500, 1010]),
    /3 of the last 4 tests are above the normal noise/
  );
});

test('A small difference in a metric that never changes is noise', t => {
  t.regex(
    noiseTab([1002, 1003, 998, 1001], () => 1000),
    /The last 4 tests are in the normal noise/
  );
});

test('The Trend tab shows no minus on a change of 0 %', t => {
  // The median of the tests before is 1020 ms, of the last tests 1019.5 ms
  const html = noiseTab([1019, 1019, 1020, 1020]);
  t.regex(html, /\(0 %\)/);
  t.notRegex(html, /−0\.0 %/);
});

const STYLE_COUNT = 'renderBlocking.recalculateStyle.beforeFCP.count';

function historyWithCauses(before, after, setupAfter = {}) {
  let history = { tests: [] };
  for (let index = 0; index < BASELINE_TESTS + CURRENT_TESTS; index++) {
    const current = index >= BASELINE_TESTS;
    history = addTest(
      history,
      index,
      { [LCP]: current ? 1200 : 1000 },
      undefined,
      current ? after : before,
      { browser: 'Chrome 159', ...(current && setupAfter) }
    );
  }
  return history;
}

test('Each test saves the possible causes', t => {
  const causes = getCauses(
    {
      googleWebVitals: { ttfb: { median: 300 } },
      renderBlocking: {
        recalculateStyle: { beforeFCP: { count: { median: 17 } } }
      },
      timings: {
        userTimings: {
          marks: { 'mw.startup': { median: 733 } },
          measures: {}
        }
      }
    },
    {
      requests: { median: 9 },
      firstParty: {
        requests: { median: 8 },
        contentTypes: { javascript: { transferSize: { median: 417_000 } } }
      }
    }
  );
  t.is(causes['googleWebVitals.ttfb'], 300);
  t.is(causes[STYLE_COUNT], 17);
  // A name with a dot stays one name
  t.is(causes['userTimings.marks.mw.startup'], 733);
  t.is(
    causes['pagexray.firstParty.contentTypes.javascript.transferSize'],
    417_000
  );
  // A page without third parties has 0 bytes of them
  t.is(causes['pagexray.thirdParty.contentTypes.javascript.transferSize'], 0);
});

test('The history keeps at most 10 marks', t => {
  const marks = Object.fromEntries(
    Array.from({ length: 15 }, (_, index) => [
      `mark${index}`,
      { median: index }
    ])
  );
  const causes = getCauses({ timings: { userTimings: { marks } } });
  t.is(Object.keys(causes).length, 10);
});

test('Each cause has a label and a unit', t => {
  t.is(getCauseLabel(STYLE_COUNT), 'Style recalculations before FCP');
  t.is(getCauseUnit(STYLE_COUNT), 'count');
  t.is(
    getCauseLabel('userTimings.marks.mw.startup'),
    'User timing mark mw.startup'
  );
  t.is(getCauseUnit('userTimings.marks.mw.startup'), 'ms');
  t.is(
    getCauseLabel('pagexray.thirdParty.contentTypes.css.transferSize'),
    'Third-party CSS transfer size'
  );
  t.is(
    getCauseUnit('pagexray.thirdParty.contentTypes.css.transferSize'),
    'bytes'
  );
});

test('A cause has windows only when enough tests saved it', t => {
  const history = historyWithCauses(
    { [STYLE_COUNT]: 7 },
    { [STYLE_COUNT]: 17 }
  );
  t.deepEqual(getCauseWindows(history, STYLE_COUNT).current, [17, 17, 17, 17]);
  // Tests from before this version have no causes
  t.is(getCauseWindows(historyOf([1000, 1000]), STYLE_COUNT), undefined);
});

test('A new browser in the last tests is a setup change', t => {
  const history = historyWithCauses({}, {}, { browser: 'Chrome 160' });
  t.deepEqual(getSetupChanges(history), [
    { field: 'browser', from: 'Chrome 159', to: 'Chrome 160' }
  ]);
  t.deepEqual(getSetupChanges(historyWithCauses({}, {})), []);
});

test('The trend tells what it could not check', t => {
  t.deepEqual(
    getUnseenCauses({
      [STYLE_COUNT]: 7,
      'cpu.longTasks.beforeFirstContentfulPaint.tasks': 1
    }),
    [
      'CPU time (Chrome with --cpu, Firefox with --browsertime.firefox.perfStats)'
    ]
  );
});

test.serial(
  'A slower metric lists the causes that changed with it',
  async t => {
    process.env.FAKE_P_VALUE = '0.001';
    try {
      const plugin = new TrendPlugin(
        { trend: { minChangePercent: 2 } },
        { messageMaker: () => ({ make: () => {} }), getLogger: () => {} },
        { postMessage: async () => {} }
      );
      plugin.trendOptions = { minChangePercent: 2 };
      const history = historyWithCauses(
        { [STYLE_COUNT]: 7, 'googleWebVitals.ttfb': 300 },
        { [STYLE_COUNT]: 17, 'googleWebVitals.ttfb': 300 },
        { browser: 'Chrome 160' }
      );
      const causes = await plugin.explain(history, history.tests.at(-1).causes);
      t.deepEqual(
        causes.changed.map(cause => cause.cause),
        [STYLE_COUNT]
      );
      t.is(causes.changed[0].baselineMedian, 7);
      t.is(causes.changed[0].currentMedian, 17);
      t.is(causes.setup[0].to, 'Chrome 160');
    } finally {
      delete process.env.FAKE_P_VALUE;
    }
  }
);

test('The history saves the causes but the page gets only the values', async t => {
  const folder = mkdtempSync(path.join(tmpdir(), 'trend-'));
  const messages = [];
  const options = {
    browser: 'chrome',
    browsertime: { connectivity: {} },
    trend: { path: folder, metrics: [LCP] }
  };
  const context = {
    messageMaker: () => ({ make: (type, data) => ({ type, data }) }),
    getLogger: () => {},
    filterRegistry: { registerFilterForType: () => {} }
  };
  const plugin = new TrendPlugin(options, context, {
    postMessage: async message => messages.push(message)
  });
  await plugin.open(context, options);
  await plugin.processMessage({
    type: 'browsertime.pageSummary',
    url: 'https://www.sitespeed.io/',
    group: 'www.sitespeed.io',
    data: {
      info: {
        timestamp: 0,
        browser: { name: 'Chrome', version: '159' },
        connectivity: { profile: 'native' }
      },
      statistics: {
        googleWebVitals: {
          largestContentfulPaint: { median: 1000 },
          ttfb: { median: 300 }
        }
      }
    }
  });
  await plugin.processMessage({ type: 'sitespeedio.summarize' });
  const history = JSON.parse(
    readFileSync(path.join(folder, 'www.sitespeed.io-chrome-trend.json'))
  );
  t.is(history.tests[0].causes['googleWebVitals.ttfb'], 300);
  t.is(history.tests[0].setup.browser, 'Chrome 159');
  t.is(history.tests[0].setup.connectivity, 'native');
  const sent = messages.find(message => message.type === 'trend.pageSummary');
  t.is(sent.data.tests[0].causes, undefined);
  t.is(sent.data.tests[0].values[LCP], 1000);
});

function slowerTab(causes) {
  const tests = Array.from({ length: 32 }, (_, index) => ({
    timestamp: `2026-11-${String(10 + Math.floor(index / 4)).padStart(2, '0')}T10:00:00+01:00`,
    values: { [LCP]: index < 28 ? 1000 : 1200 }
  }));
  return renderTab({
    metrics: {
      googleWebVitals: {
        largestContentfulPaint: {
          isSlower: 1,
          change: 20,
          pValue: 0.0001,
          baselineMedian: 1000,
          currentMedian: 1200,
          limit: 1100
        }
      }
    },
    tests,
    causes,
    missing: [],
    followed: [LCP],
    required: BASELINE_TESTS + CURRENT_TESTS,
    currentTests: CURRENT_TESTS
  });
}

test('The Trend tab lists what changed at the same time', t => {
  const html = slowerTab({
    changed: [
      {
        cause: STYLE_COUNT,
        label: 'Style recalculations before FCP',
        unit: 'count',
        baselineMedian: 7,
        currentMedian: 17,
        change: 142.9
      }
    ],
    setup: [{ field: 'browser', from: 'Chrome 159', to: 'Chrome 160' }],
    unseen: ['long tasks (Chrome)']
  });
  t.regex(html, /What changed at the same time/);
  t.regex(html, /Style recalculations before FCP: 7 → 17 \(\+143 %\)/);
  t.regex(html, /Browser Chrome 159 → Chrome 160/);
  t.regex(html, /could not check long tasks \(Chrome\)/);
});

test('The Trend tab tells when no cause changed', t => {
  const html = slowerTab({ changed: [], setup: [], unseen: [] });
  t.regex(html, /None of the possible causes that the trend saves changed/);
});
