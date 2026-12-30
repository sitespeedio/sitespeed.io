export function addOptions(yargs) {
  yargs
    .option('trend.enable', {
      type: 'boolean',
      describe:
        'Find out if a page got slower over time. Compares the medians of the tests of the last day with the week before (at least the last 4 tests with the 28 tests before). Needs Python with scipy, like the compare plugin.',
      group: 'trend'
    })
    .option('trend.path', {
      type: 'string',
      describe:
        'The folder for the trend history, one file for each page. Keep the folder between tests, for example mount it when you run in Docker. Default is --compare.baselinePath, and without it the current folder.',
      group: 'trend'
    })
    .option('trend.metrics', {
      type: 'array',
      nargs: 1,
      default: [
        'googleWebVitals.largestContentfulPaint',
        'googleWebVitals.firstContentfulPaint',
        'googleWebVitals.cumulativeLayoutShift'
      ],
      describe:
        'A metric to follow, as its path in the statistics of the browsertime page summary, or a PageXray size that starts with pagexray., for example pagexray.firstParty.contentTypes.javascript.transferSize. Repeat the option to follow more metrics. Lower values must be better. Cumulative Layout Shift is only followed in Chrome and Edge, the browsers that measure it.',
      group: 'trend'
    })
    .option('trend.minChangePercent', {
      type: 'number',
      default: 10,
      describe:
        'The smallest change in percent of the baseline median that counts as slower. Use a lower value, for example 2, for WebPageReplay tests.',
      group: 'trend'
    })
    .option('trend.minChangeValue', {
      type: 'number',
      default: 100,
      describe:
        'The smallest change in milliseconds that counts as slower. Use a lower value, for example 10, for WebPageReplay tests. Cumulative Layout Shift uses --trend.minChangeCLS.',
      group: 'trend'
    })
    .option('trend.minChangeCLS', {
      type: 'number',
      default: 0.01,
      describe:
        'The smallest change in Cumulative Layout Shift that counts as slower. Without it, a page with almost no layout shift would alert on tiny changes, because they are many percent.',
      group: 'trend'
    })
    .option('trend.minChangeSize', {
      type: 'number',
      default: 10_240,
      describe:
        'The smallest change in bytes that counts as bigger, for the PageXray sizes. Without it, a page with almost no third-party JavaScript would alert when it grows by a few bytes.',
      group: 'trend'
    });
}
