import { get } from '../../support/objectPath.js';
import { time } from '../../support/helpers/time.js';

export function pickMedianRun(runs, pageInfo) {
  // Choose the median run. Early first version, in the future we can make
  // this configurable through the CLI
  // If we have SpeedIndex use that else backup with loadEventEnd
  const speedIndexMedian = get(
    pageInfo,
    'data.browsertime.pageSummary.statistics.visualMetrics.SpeedIndex.median'
  );
  const loadEventEndMedian = get(
    pageInfo,
    'data.browsertime.pageSummary.statistics.timings.loadEventEnd.median'
  );
  if (speedIndexMedian) {
    for (let run of runs) {
      if (
        // https://github.com/sitespeedio/sitespeed.io/issues/3618
        run.data.browsertime.run.visualMetrics &&
        speedIndexMedian === run.data.browsertime.run.visualMetrics.SpeedIndex
      ) {
        return {
          name: 'SpeedIndex',
          runIndex: run.runIndex + 1
        };
      }
    }
  } else if (loadEventEndMedian) {
    for (let rumRuns of runs) {
      // make sure we run Browsertime for that run = 3 runs WPT and 2 runs BT
      if (
        rumRuns.data.browsertime &&
        loadEventEndMedian === rumRuns.data.browsertime.run.timings.loadEventEnd
      ) {
        return {
          name: 'LoadEventEnd',
          runIndex: rumRuns.runIndex + 1
        };
      }
    }
  }
  return {
    name: '',
    runIndex: 1,
    default: true
  };
}
// Single-line summaries used as the page's <meta name="description">.
// Keep as one line so search engines and bookmark previews don't show
// the source-code indentation, and so that screen readers don't pause
// on every newline.
export function getMetricsFromRun(pageInfo) {
  const visualMetrics = get(pageInfo, 'data.browsertime.run.visualMetrics');
  const timings = get(pageInfo, 'data.browsertime.run.timings');
  if (visualMetrics) {
    return `First Visual Change: ${visualMetrics.FirstVisualChange}, Speed Index: ${visualMetrics.SpeedIndex}, Visual Complete 85%: ${visualMetrics.VisualComplete85}, Last Visual Change: ${visualMetrics.LastVisualChange}`;
  }
  if (timings && timings.loadEventEnd) {
    return `Load Event End: ${timings.loadEventEnd}`;
  }
  return '';
}
export function getMetricsFromPageSummary(pageInfo) {
  const visualMetrics = get(
    pageInfo,
    'data.browsertime.pageSummary.statistics.visualMetrics'
  );
  const timings = get(
    pageInfo,
    'data.browsertime.pageSummary.statistics.timings'
  );
  if (visualMetrics) {
    return `Median First Visual Change: ${visualMetrics.FirstVisualChange.median}, Median Speed Index: ${visualMetrics.SpeedIndex.median}, Median Visual Complete 85%: ${visualMetrics.VisualComplete85.median}, Median Last Visual Change: ${visualMetrics.LastVisualChange.median}`;
  }
  // Previous version had a chained ternary whose `'' + timings.fullyLoaded`
  // expression was always truthy, so the fullyLoaded fallback never fired.
  if (timings) {
    if (timings.loadEventEnd) {
      return `Median Load Event End: ${timings.loadEventEnd.median}`;
    }
    if (timings.fullyLoaded) {
      return `Median Fully Loaded: ${timings.fullyLoaded.median}`;
    }
  }
  return '';
}

const median = path => statistics => get(statistics, path + '.median');

// Same cutoffs and grade names as the Web Vitals in the summary hero.
const shareVitals = [
  {
    name: 'TTFB',
    value: median('timings.pageTimings.backEndTime'),
    improve: 800,
    poor: 1800
  },
  {
    name: 'FCP',
    value: median('timings.paintTiming["first-contentful-paint"]'),
    improve: 1800,
    poor: 3000
  },
  {
    name: 'LCP',
    // renderTime is 0 for cross-origin images without Timing-Allow-Origin.
    value: statistics =>
      Math.max(
        median('timings.largestContentfulPaint.renderTime')(statistics) || 0,
        median('timings.largestContentfulPaint.loadTime')(statistics) || 0
      ) || undefined,
    improve: 2500,
    poor: 4000
  },
  {
    name: 'TBT',
    value: median('cpu.longTasks.totalBlockingTime'),
    improve: 200,
    poor: 600
  },
  {
    name: 'CLS',
    value: median('pageinfo.cumulativeLayoutShift'),
    format: value => Number(value).toFixed(2),
    improve: 0.1,
    poor: 0.25
  },
  {
    name: 'INP',
    value: median('timings.interactionToNextPaint'),
    improve: 200,
    poor: 500
  }
];

function grade(value, vital) {
  if (value >= vital.poor) {
    return 'Poor';
  }
  return value >= vital.improve ? 'Improve' : 'Good';
}

// The graded medians in one line, for the preview when someone shares the page.
export function getWebVitalsSummary(pageInfo) {
  const statistics = get(pageInfo, 'data.browsertime.pageSummary.statistics');
  const parts = [];
  for (const vital of shareVitals) {
    const value = vital.value(statistics);
    if (value == undefined) {
      continue;
    }
    const formatted = vital.format
      ? vital.format(value)
      : time.ms(Math.round(value));
    parts.push(`${vital.name} ${formatted} ${grade(value, vital)}`);
  }
  return parts.join(' · ');
}
