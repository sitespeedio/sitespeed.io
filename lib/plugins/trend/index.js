import fs from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SitespeedioPlugin } from '@sitespeed.io/plugin';
import { getLogger } from '@sitespeed.io/log';
import { get, set } from '../../support/objectPath.js';

import { runStatisticalTests } from '../compare/helper.js';
import { urlToId } from '../compare/index.js';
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
} from './trend.js';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const log = getLogger('sitespeedio.plugin.trend');
const require = createRequire(import.meta.url);
const { version } = require('../../../package.json');
// Something that was 0 before is the largest change
const changeSize = cause =>
  cause.baselineMedian > 0 ? cause.change : Infinity;
const STATISTICAL_OPTIONS = {
  test_type: 'mannwhitneyu',
  alternative: 'greater',
  use_continuity: false,
  method: 'auto',
  nan_policy: 'omit'
};

const CLS = 'googleWebVitals.cumulativeLayoutShift';
// Only Chromium browsers measure layout shift. Without this, every
// Firefox and Safari test would warn that the default metric is missing.
const CHROMIUM_ONLY = new Set([CLS]);

const DEFAULT_METRICS_PAGESUMMARY = [
  'metrics.*.*.isSlower',
  'metrics.*.*.change',
  // PageXray metrics are deeper, for example
  // pagexray.firstParty.contentTypes.javascript.transferSize
  'metrics.pagexray.*.*.isSlower',
  'metrics.pagexray.*.*.change',
  'metrics.pagexray.*.*.*.isSlower',
  'metrics.pagexray.*.*.*.change',
  'metrics.pagexray.*.*.*.*.isSlower',
  'metrics.pagexray.*.*.*.*.change'
];

const PAGEXRAY = 'pagexray.';

// A page without third parties has no third-party values, but it has 0
// bytes of them. Without the 0, the trend could not see a page that
// starts to load them.
function getMedian(metric, browsertime, pagexray) {
  if (!metric.startsWith(PAGEXRAY)) {
    return get(browsertime.data.statistics, `${metric}.median`);
  }
  const statistics = pagexray?.data.statistics;
  if (statistics?.requests === undefined) {
    return;
  }
  const path = metric.slice(PAGEXRAY.length);
  const value = get(statistics, `${path}.median`);
  return value === undefined && /^(first|third)Party\./.test(path) ? 0 : value;
}

async function readHistory(file) {
  try {
    return JSON.parse(await fs.readFile(file));
  } catch {
    return { tests: [] };
  }
}

export default class TrendPlugin extends SitespeedioPlugin {
  constructor(options, context, queue) {
    super({ name: 'trend', options, context, queue });
  }

  async open(context, options) {
    this.options = options;
    this.trendOptions = options.trend;
    this.metrics = ['chrome', 'edge'].includes(options.browser ?? 'chrome')
      ? options.trend.metrics
      : options.trend.metrics.filter(metric => !CHROMIUM_ONLY.has(metric));
    this.resultUrls = context.resultUrls;
    this.browsertimes = {};
    this.pagexrays = {};
    this.aliases = {};
    this.pug = readFileSync(
      path.resolve(__dirname, 'pug', 'index.pug'),
      'utf8'
    );
    context.filterRegistry.registerFilterForType(
      DEFAULT_METRICS_PAGESUMMARY,
      'trend.pageSummary'
    );
  }

  async processMessage(message) {
    switch (message.type) {
      case 'sitespeedio.setup': {
        super.sendMessage('html.pug', {
          id: 'trend',
          name: 'Trend',
          pug: this.pug,
          type: 'pageSummary'
        });
        break;
      }
      case 'browsertime.alias': {
        this.aliases[message.url] = message.data;
        break;
      }
      case 'browsertime.pageSummary': {
        this.browsertimes[message.url] = message;
        break;
      }
      case 'pagexray.pageSummary': {
        this.pagexrays[message.url] = message;
        break;
      }
      case 'sitespeedio.summarize': {
        for (const [url, browsertime] of Object.entries(this.browsertimes)) {
          await this.trend(url, browsertime);
        }
        break;
      }
    }
  }

  async trend(url, browsertime) {
    const file = path.resolve(
      this.trendOptions.path ||
        this.options.compare?.baselinePath ||
        process.cwd(),
      `${urlToId(url, this.options)}-trend.json`
    );
    const values = {};
    for (const metric of this.metrics) {
      const value = getMedian(metric, browsertime, this.pagexrays[url]);
      if (value !== undefined) {
        values[metric] = value;
      }
    }
    const missing = this.metrics.filter(metric => values[metric] === undefined);
    if (missing.length > 0) {
      log.warning(
        'The test of %s has no %s, so the trend cannot follow it. Check --trend.metrics',
        url,
        missing.join(', ')
      );
    }
    // A test without any of the metrics would count as a test in the
    // history but give nothing to compare
    if (Object.keys(values).length === 0) {
      const { tests } = await readHistory(file);
      return this.sendTrend(url, browsertime, tests, missing);
    }
    // Each dot in the Trend tab links to its test. Without a result base
    // URL the other tests are in folders the page cannot know.
    const causes = getCauses(
      browsertime.data.statistics,
      this.pagexrays[url]?.data.statistics
    );
    const browser = browsertime.data.info.browser;
    const history = addTest(
      await readHistory(file),
      browsertime.data.info.timestamp,
      values,
      this.resultUrls?.hasBaseUrl()
        ? this.resultUrls.absoluteSummaryPageUrl(url, this.aliases[url]) +
            'index.html'
        : undefined,
      causes,
      {
        browser: browser ? `${browser.name} ${browser.version}` : undefined,
        sitespeedio: version,
        connectivity: browsertime.data.info.connectivity?.profile
      }
    );
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(history));

    const input = {
      options: STATISTICAL_OPTIONS,
      metrics: { trend: {} }
    };
    for (const metric of this.metrics) {
      const windows = getWindows(history, metric);
      if (windows) {
        input.metrics.trend[metric] = windows;
      }
    }
    if (Object.keys(input.metrics.trend).length === 0) {
      log.info(
        'The trend for %s starts when there are %s tests, now %s',
        url,
        BASELINE_TESTS + CURRENT_TESTS,
        history.tests.length
      );
      return this.sendTrend(url, browsertime, history.tests, missing);
    }

    const results = await runStatisticalTests(input);
    if (!results) {
      return this.sendTrend(url, browsertime, history.tests, missing);
    }
    const metrics = {};
    let isSlower = false;
    for (const [metric, windows] of Object.entries(input.metrics.trend)) {
      const verdict = getVerdict(
        windows.baseline,
        windows.current,
        results.trend[metric]['p-value'],
        this.trendOptions.minChangePercent,
        this.minChange(metric)
      );
      isSlower ||= verdict.isSlower === 1;
      set(metrics, metric, verdict);
    }
    return this.sendTrend(
      url,
      browsertime,
      history.tests,
      missing,
      metrics,
      isSlower ? await this.explain(history, causes) : undefined
    );
  }

  // Only when a metric got slower: the statistics run in Python
  async explain(history, causes) {
    const input = { options: STATISTICAL_OPTIONS, metrics: { trend: {} } };
    for (const cause of Object.keys(causes)) {
      const windows = getCauseWindows(history, cause);
      if (windows) {
        input.metrics.trend[cause] = windows;
      }
    }
    const results =
      Object.keys(input.metrics.trend).length > 0
        ? await runStatisticalTests(input)
        : undefined;
    const changed = [];
    for (const [cause, windows] of Object.entries(input.metrics.trend)) {
      const verdict = getVerdict(
        windows.baseline,
        windows.current,
        results?.trend[cause]?.['p-value'],
        this.trendOptions.minChangePercent,
        0
      );
      if (verdict.isSlower === 1) {
        changed.push({
          cause,
          label: getCauseLabel(cause),
          unit: getCauseUnit(cause),
          baselineMedian: verdict.baselineMedian,
          currentMedian: verdict.currentMedian,
          change: verdict.change
        });
      }
    }
    return {
      changed: changed.toSorted((a, b) => changeSize(b) - changeSize(a)),
      setup: getSetupChanges(history),
      unseen: getUnseenCauses(causes)
    };
  }

  minChange(metric) {
    if (metric === CLS) {
      return this.trendOptions.minChangeCLS;
    }
    return metric.startsWith(PAGEXRAY) && metric.endsWith('Size')
      ? this.trendOptions.minChangeSize
      : this.trendOptions.minChangeValue;
  }

  // Sent for every test, also before there are enough tests, so the HTML
  // can show the history. Graphite only gets the verdicts (the filter).
  sendTrend(url, browsertime, tests, missing, metrics = {}, causes) {
    const sizes = getWindowSizes(tests.map(test => test.timestamp)) ?? {
      current: CURRENT_TESTS,
      baseline: BASELINE_TESTS
    };
    return super.sendMessage(
      'trend.pageSummary',
      {
        metrics,
        // The causes stay in the history file, so the page does not grow
        tests: tests.map(test => ({
          timestamp: test.timestamp,
          values: test.values,
          ...(test.resultUrl && { resultUrl: test.resultUrl })
        })),
        causes,
        missing,
        followed: this.metrics,
        required: BASELINE_TESTS + CURRENT_TESTS,
        currentTests: sizes.current,
        baselineTests: sizes.baseline
      },
      {
        url,
        group: browsertime.group,
        runTime: browsertime.runTime
      }
    );
  }
}
