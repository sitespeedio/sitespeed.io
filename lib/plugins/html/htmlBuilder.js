import path from 'node:path';
import { platform, hostname } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import ts from '../../support/time.js';
import { getLogger } from '@sitespeed.io/log';
import { get, merge } from '../../support/objectPath.js';

const log = getLogger('sitespeedio.plugin.html');
const require = createRequire(import.meta.url);
const { dependencies, version } = require('../../../package.json');
import { renderTemplate } from './renderer.js';
import {
  pickMedianRun,
  getMetricsFromPageSummary,
  getMetricsFromRun,
  getWebVitalsSummary
} from './metricHelper.js';

import * as helpers from '../../support/helpers/index.js';
import * as _html from './defaultConfig.js';
import summaryBoxesSetup from './setup/summaryBoxes.js';
import detailedSetup from './setup/detailed.js';
import { getFilmstrip, getFilmstripFrames } from '../browsertime/filmstrip.js';
import getScripts from './getScripts.js';
import { pagesToCsv } from './pagesCsv.js';
import friendlyNames from '../../support/friendlynames.js';
import { toArray, isEmpty } from '../../support/util.js';
import { getOS, osName } from '../../support/osUtil.js';
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const TIME_FORMAT = 'YYYY-MM-DD HH:mm:ss';

export class HTMLBuilder {
  constructor(context, options) {
    this.storageManager = context.storageManager;
    this.timestamp = context.timestamp.format(TIME_FORMAT);
    this.options = options;
    this.summary = {};
    this.context = context;
    this.pageRuns = [];
    this.pageSummaries = [];
    this.summaries = [];
    this.inlineCSS = [];
  }

  addType(id, name, type) {
    switch (type) {
      case 'run': {
        this.pageRuns.push({ id, name });
        break;
      }
      case 'pageSummary': {
        this.pageSummaries.push({ id, name });
        break;
      }
      case 'summary': {
        this.summaries.push({ id, name });
        break;
      }
      default: {
        log.info('Got a undefined page type ' + type);
      }
    }
  }

  addInlineCSS(css) {
    this.inlineCSS.push(css);
  }

  async render(dataCollector) {
    const options = this.options;
    const name = this.context.name;
    const timestamp = this.timestamp;
    const nTestedPages = dataCollector.getURLs().length;
    log.debug('Render HTML for %s page(s) ', nTestedPages);
    const errors = dataCollector.getErrorUrls();
    // If we have any errors that are not linked to a URL, add them
    if (Object.keys(dataCollector.getErrors()).length > 0) {
      errors['generic'] = dataCollector.getErrors();
    }
    const css = this.inlineCSS.join('');
    const assetsBaseURL = this.options.html.assetsBaseURL;
    if (Object.keys(errors).length > 0) {
      this.summary.errors = {
        errors,
        menu: 'errors'
      };
    }

    const validPages = dataCollector.getWorkingUrls();
    // The coach plugin makes its page summary from the first run. Use the
    // median run, like the rest of the report, so that the advice matches the
    // CPU tab and the waterfall. This changes only the HTML.
    for (const [url, pageInfo] of Object.entries(validPages)) {
      const runPages = dataCollector.getURLRuns(url);
      const medianRun = pickMedianRun(runPages, pageInfo);
      const medianCoach = get(
        runPages[medianRun.runIndex - 1],
        'data.coach.run'
      );
      if (pageInfo.data.coach && medianCoach) {
        pageInfo.data.coach = {
          ...pageInfo.data.coach,
          pageSummary: medianCoach
        };
      }
    }
    const summaryBoxes = summaryBoxesSetup(dataCollector.getSummary('index'));
    const detailedBoxes = detailedSetup(dataCollector.getSummary('detailed'));

    // Compact per-page medians for the scorecard class list on the start
    // page. Missing metrics stay undefined so the template can degrade.
    const scorecardPages = Object.entries(validPages).map(([url, pageInfo]) => {
      const alias =
        (options.urlsMetaData &&
          options.urlsMetaData[url] &&
          options.urlsMetaData[url].urlAlias) ||
        get(pageInfo, 'data.browsertime.pageSummary.info.alias');
      return {
        url,
        displayName: alias || url,
        href: pageInfo.path + 'index.html',
        lcp: get(
          pageInfo,
          'data.browsertime.pageSummary.statistics.timings.largestContentfulPaint.renderTime.median'
        ),
        cls: get(
          pageInfo,
          'data.browsertime.pageSummary.statistics.pageinfo.cumulativeLayoutShift.median'
        ),
        tbt: get(
          pageInfo,
          'data.browsertime.pageSummary.statistics.cpu.longTasks.totalBlockingTime.median'
        ),
        speedIndex: get(
          pageInfo,
          'data.browsertime.pageSummary.statistics.visualMetrics.SpeedIndex.median'
        ),
        transferSize: get(
          pageInfo,
          'data.pagexray.pageSummary.statistics.transferSize.median'
        ),
        coachScore: get(
          pageInfo,
          'data.coach.pageSummary.advice.performance.score'
        ),
        documentStatus: helpers.documentStatus(
          get(pageInfo, 'data.pagexray.pageSummary')
        )
      };
    });

    this.summary.pages = {
      pageTitle: `Overview of ${helpers.plural(
        nTestedPages,
        'page'
      )} for ${name} at ${timestamp}`,
      pageDescription: 'See all the tested pages on a high level.',
      pages: validPages
    };

    this.summary.index = {
      pageTitle: `Executive Summary for ${name} tested ${helpers.plural(
        nTestedPages,
        'page'
      )} at ${timestamp}`,
      pageDescription:
        'Executive summary of the sitespeed.io result. Act on red/yellow/green.',
      boxes: summaryBoxes.filter(Boolean),
      scorecardPages
    };

    this.summary.detailed = {
      pageTitle: `Detailed summary for ${name} tested ${helpers.plural(
        nTestedPages,
        'page'
      )} at ${timestamp}`,
      pageDescription:
        'Every collected metric for the tested pages, grouped by concern, with the spread across all runs.',
      metrics: detailedBoxes
    };

    this.summary.domains = {
      pageTitle: `The most used domains for ${name} tested at ${timestamp}`,
      pageDescription:
        'A list of the most used domains and the respective timings'
    };

    this.summary.assets = {
      pageTitle: `The heaviest assets for ${name} tested at ${timestamp}`,
      pageDescription: 'A list of the heaviest assets for the analysed pages.'
    };

    this.summary.toplist = {
      pageTitle: `Largest assets by type for ${name} tested at ${timestamp}`,
      pageDescription: 'A list of the largest assets for the analysed pages.'
    };

    this.summary.settings = {
      pageTitle: `Runtime settings ${timestamp}`,
      pageDescription: 'Runtime settings for your run.'
    };

    if (options.multi && options.html.showScript) {
      const scripts = await getScripts(options);
      this.summary.scripts = {
        pageTitle: `Scripts used to run the analysis`,
        pageDescription:
          'The user scripts that drove the test runs in this report.',
        scripts
      };
    }

    if (options.budget) {
      const budget = dataCollector.getBudget();
      let totalFailing = 0;
      let totalWorking = 0;
      for (const url of Object.keys(budget.failing)) {
        totalFailing = totalFailing + budget.failing[url].length;
      }
      for (const url of Object.keys(budget.working)) {
        totalWorking = totalWorking + budget.working[url].length;
      }
      const aliasToUrl = {};
      for (let url of Object.keys(options.urlsMetaData)) {
        aliasToUrl[options.urlsMetaData[url].urlAlias] = url;
      }
      this.summary.budget = {
        pageTitle: `Performance budget for ${name} with ${totalWorking} working and ${totalFailing} failing budgets.`,
        pageDescription: 'The list of failing and working performance budgets.',
        budget,
        totalFailing,
        totalWorking,
        aliasToUrl
      };
    }

    // TODO check that the coach is available
    const aPage = validPages[Object.keys(validPages)[0]];
    const coachData = get(aPage, 'data.coach.pageSummary.advice');
    this.summary.help = {
      pageTitle: 'Definitions and help for all metrics',
      pageDescription:
        'What every metric in the report means and how to read the numbers.',
      coach: coachData
    };

    let browser;
    let android;
    let ios;
    let connectivity;
    let usingBrowsertime;
    let cpuBenchmark;
    let windowSize;
    // The cookie consent result of each page, from --browsertime.consent
    const consents = [];
    const urlPageRenders = [];
    let pageNumber = 0;
    const testedPages = Object.keys(validPages).length;
    for (let url of Object.keys(validPages)) {
      const pageInfo = validPages[url];
      const runPages = dataCollector.getURLRuns(url);
      const medianRun = pickMedianRun(runPages, pageInfo);
      // If we have multiple URLs in the same HAR the median run must be converted
      // to the right run in the HAR
      const harIndex = pageNumber + (medianRun.runIndex - 1) * testedPages;
      let summaryPageHAR = get(pageInfo, 'data.browsertime.har');
      pageNumber++;
      // In the future we can fix so we just pickup the setup messages
      usingBrowsertime = pageInfo.data.browsertime;
      // if we don't use Browsertime, we don't get the browser version

      browser = usingBrowsertime
        ? {
            name: pageInfo.data.browsertime.pageSummary.info.browser.name,
            version: pageInfo.data.browsertime.pageSummary.info.browser.version,
            userAgent:
              pageInfo.data.browsertime.pageSummary.info.browser.userAgent,
            args: pageInfo.data.browsertime.pageSummary.info.browser.args,
            traceCategories:
              pageInfo.data.browsertime.pageSummary.info.browser
                .traceCategories,
            preference:
              pageInfo.data.browsertime.pageSummary.info.browser.preference,
            preferences:
              pageInfo.data.browsertime.pageSummary.info.browser.preferences,
            binary: pageInfo.data.browsertime.pageSummary.info.browser.binary,
            binaryPath:
              pageInfo.data.browsertime.pageSummary.info.browser.binaryPath,
            profile: pageInfo.data.browsertime.pageSummary.info.browser.profile,
            mobileEmulation:
              pageInfo.data.browsertime.pageSummary.info.browser
                .mobileEmulation,
            extensions:
              pageInfo.data.browsertime.pageSummary.info.browser.extensions,
            androidPackage:
              pageInfo.data.browsertime.pageSummary.info.browser.androidPackage,
            androidActivity:
              pageInfo.data.browsertime.pageSummary.info.browser
                .androidActivity,
            geckoProfilerFeatures:
              pageInfo.data.browsertime.pageSummary.info.browser
                .geckProfilerFeatures
          }
        : {
            name: '',
            version: ''
          };
      cpuBenchmark = get(
        pageInfo,
        'data.browsertime.pageSummary.browserScripts[0].browser.cpuBenchmark'
      );
      windowSize = get(
        pageInfo,
        'data.browsertime.pageSummary.browserScripts[0].browser.windowSize'
      );
      const consent = get(
        pageInfo,
        'data.browsertime.pageSummary.info.consent'
      );
      if (consent) {
        consents.push({ url, ...consent });
      }
      android = get(pageInfo, 'data.browsertime.pageSummary.info.android');
      ios = get(pageInfo, 'data.browsertime.pageSummary.info.ios');
      connectivity = get(
        pageInfo,
        'data.browsertime.pageSummary.info.connectivity'
      );

      // if we are on the summary page we inline the HAR and then make sure
      // we only pick one HAR run (medianRun). But you can also choose to
      // fetch the HAR in the HTML, then it isn't included.
      if (!(isEmpty(runPages) || options.html.showAllWaterfallSummary)) {
        // only if we have some browsertime metrics, take the HAR and pass it to the summary
        const har = get(runPages[medianRun], 'data.browsertime.run.har');
        if (har) {
          summaryPageHAR = har;
        }
      }

      // First get the alias from Browsertime
      let daurlAlias = get(pageInfo, 'data.browsertime.pageSummary.info.alias');
      if (
        options.urlsMetaData &&
        options.urlsMetaData[url] &&
        options.urlsMetaData[url].urlAlias
      ) {
        daurlAlias = options.urlsMetaData[url].urlAlias;
      }

      // Take the timestamp from the first run from Browsertime. If you
      // don't use browsertime fallback,
      const summaryTimestamp = pageInfo.data.browsertime
        ? ts(pageInfo.data.browsertime.pageSummary.timestamps[0]).format(
            TIME_FORMAT
          )
        : timestamp;

      // Add pugs for extra plugins
      const pugs = {};
      const pageSummaries = this.pageSummaries.filter(
        summary => !!get(pageInfo.data, [summary.id, 'pageSummary'])
      );
      // We use this for the filmstrip and in the  future we should use the data there
      // as median run all over in the HTML
      const medianPageInfo = runPages[medianRun.runIndex - 1];
      let filmstripData =
        medianPageInfo && medianPageInfo.data && medianPageInfo.data.browsertime
          ? await getFilmstrip(
              medianPageInfo.data.browsertime.run,
              medianRun.runIndex,
              this.storageManager.getFullPathToURLDir(url, daurlAlias),
              options
            )
          : [];
      // A run without a filmstrip has no frame folder
      const filmstripFrames = await getFilmstripFrames(
        this.storageManager.getFullPathToURLDir(url, daurlAlias),
        medianRun.runIndex
      ).catch(() => []);
      let rootPath = this.storageManager.rootPathFromUrl(url, daurlAlias);
      // A stopped test or a failed iteration gives fewer runs than
      // --iterations, and the templates count runs from the options
      const urlOptions =
        runPages.length > 0 &&
        runPages.length !== options.browsertime.iterations
          ? {
              ...options,
              browsertime: {
                ...options.browsertime,
                iterations: runPages.length
              }
            }
          : options;
      let data = {
        daurl: url,
        daurlAlias,
        pageInfo,
        options: urlOptions,
        runPages,
        harIndex,
        summaryPageHAR,
        medianRun,
        browser,
        connectivity,
        android,
        ios,
        hasScreenShots: dataCollector.browsertimeScreenshots,
        screenShotType: dataCollector.browsertimeScreenshotsType,
        css,
        filmstrip: filmstripData,
        filmstripFrames,
        h: helpers,
        JSON,
        get,
        rootPath,
        resultUrls: this.context.resultUrls,
        assetsPath: assetsBaseURL || rootPath,
        sitespeedioURL: options.html.homeurl,
        menu: 'pages',
        pageTitle: `Summary for ${helpers.plural(
          urlOptions.browsertime.iterations,
          'run'
        )} ${url} at ${summaryTimestamp}`,
        pageDescription: `${getMetricsFromPageSummary(
          pageInfo
        )}, collected by sitespeed.io ${version}`,
        headers: this.summary,
        version: version,
        timestamp: summaryTimestamp,
        context: this.context,
        pageSummaries,
        sharePreview: this._getSharePreview(
          url,
          daurlAlias,
          pageInfo,
          medianRun,
          dataCollector
        )
      };

      for (const summary of pageSummaries) {
        pugs[summary.id] = renderTemplate(summary.id, data);
      }
      data.pugs = pugs;

      const mySummary = pageInfo;

      await this._renderUrlPage(url, 'index', data, daurlAlias);
      for (let runIndex of Object.keys(runPages)) {
        const iteration = Number(runIndex) + 1;
        const pugs = {};
        const pageInfo = runPages[runIndex];
        const runTimestamp = get(
          pageInfo,
          'data.browsertime.run.timestamp',
          this.timestamp
        );

        const filmstripData = pageInfo.data.browsertime
          ? await getFilmstrip(
              pageInfo.data.browsertime.run,
              iteration,
              this.storageManager.getFullPathToURLDir(url, daurlAlias),
              options
            )
          : [];
        const filmstripFrames = await getFilmstripFrames(
          this.storageManager.getFullPathToURLDir(url, daurlAlias),
          iteration
        ).catch(() => []);
        const pageRuns = this.pageRuns.filter(
          run => !!get(pageInfo.data, [run.id, 'run'])
        );
        let rootPath = this.storageManager.rootPathFromUrl(url, daurlAlias);
        let data = {
          daurl: url,
          daurlAlias,
          iteration,
          runIndex,
          harIndex: options.multi
            ? pageNumber + Number(runIndex) * testedPages - 1
            : runIndex, // TODO add docs
          pageInfo,
          options,
          runPages,
          browser,
          connectivity,
          android,
          ios,
          hasScreenShots: dataCollector.browsertimeScreenshots,
          screenShotType: dataCollector.browsertimeScreenshotsType,
          css,
          h: helpers,
          urlLink: './index.html',
          filmstrip: filmstripData,
          filmstripFrames,
          JSON: JSON,
          get,
          rootPath,
          resultUrls: this.context.resultUrls,
          assetsPath: assetsBaseURL || rootPath,
          sitespeedioURL: options.html.homeurl,
          menu: 'pages',
          pageTitle: `Run ${
            Number.parseInt(runIndex) + 1
          } for ${url} at ${runTimestamp}`,
          pageDescription: `${getMetricsFromRun(
            pageInfo
          )}, collected by sitespeed.io ${version}`,
          headers: this.summary,
          version: version,
          timestamp: runTimestamp,
          friendlyNames,
          context: this.context,
          pageRuns
        };
        // Add pugs for extra plugins
        for (const run of pageRuns) {
          pugs[run.id] = renderTemplate(run.id, data);
        }

        data.pugs = pugs;
        urlPageRenders.push(
          this._renderUrlRunPage(
            url,
            Number.parseInt(runIndex) + 1,
            data,
            daurlAlias
          )
        );

        // Do only once per URL
        if (Number.parseInt(runIndex) === 0) {
          data.mySummary = mySummary;
          urlPageRenders.push(
            this._renderMetricSummaryPage(url, 'metrics', data, daurlAlias)
          );
        }
      }
    }

    // Kind of clumsy way to decide if the user changed HTML summaries,
    // so we in the pug can automatically add visual metrics
    const hasPageSummaryMetricInput =
      options.html.pageSummaryMetrics !== _html.pageSummaryMetrics;

    let osInfo = osName();
    if (platform() === 'linux') {
      const linux = await getOS();
      osInfo = `${linux.dist} ${linux.release}`;
    }

    // do this late so we can pickup data (browser/android etc)
    const summaryRenders = Object.keys(this.summary).map(name =>
      this._renderSummaryPage(
        name,
        merge(
          {
            options,
            noPages:
              dataCollector.getURLs().length +
              dataCollector.getRemovedURLs().length,
            removedUrls: dataCollector.getRemovedURLs(),
            css,
            h: helpers,
            rootPath: '',
            assetsPath: assetsBaseURL || '',
            sitespeedioURL: options.html.homeurl,
            menu: name,
            pageTitle: name,
            pageDescription: '',
            browser,
            hostname: hostname(),
            cpuBenchmark,
            windowSize,
            consents,
            os: osInfo,
            connectivity,
            android,
            ios,
            usingBrowsertime,
            usingWebPageTest: false,
            headers: this.summary,
            version: version,
            browsertimeVersion: dependencies.browsertime,
            timestamp: this.timestamp,
            context: this.context,
            get,
            friendlyNames,
            hasPageSummaryMetricInput,
            html: {
              pageSummaryMetrics: toArray(options.html.pageSummaryMetrics)
            }
          },
          dataCollector.getSummary(name),
          this.summary[name]
        )
      )
    );

    if (options.csv?.enable) {
      summaryRenders.push(
        this.storageManager.writeHtml(
          pagesToCsv(
            validPages,
            toArray(options.html.pageSummaryMetrics),
            friendlyNames,
            options.urlsMetaData
          ),
          'pages.csv'
        )
      );
    }

    let res;
    res = this.options.html.assetsBaseURL
      ? Promise.resolve()
      : this.storageManager.copyToResultDir(path.join(__dirname, 'assets'));

    return res.then(() =>
      Promise.allSettled(summaryRenders)
        .then(() => Promise.allSettled(urlPageRenders))
        .then(() =>
          log.info('HTML stored in %s', this.storageManager.getBaseDir())
        )
    );
  }

  // Chat apps and social media read these tags when someone shares the page.
  // An image needs an absolute URL, so it needs resultBaseURL.
  _getSharePreview(url, alias, pageInfo, medianRun, dataCollector) {
    const resultUrls = this.context.resultUrls;
    const pageUrl = resultUrls.hasBaseUrl()
      ? resultUrls.absoluteSummaryPageUrl(url, alias)
      : undefined;
    const webVitals = getWebVitalsSummary(pageInfo);
    return {
      title: decodeURIComponent(alias || url),
      description: webVitals
        ? `${webVitals} · tested with sitespeed.io`
        : 'Tested with sitespeed.io',
      url: pageUrl,
      image:
        pageUrl && dataCollector.browsertimeScreenshots
          ? `${pageUrl}data/screenshots/${medianRun.runIndex}/afterPageCompleteCheck.${dataCollector.browsertimeScreenshotsType}`
          : undefined
    };
  }

  async _renderUrlPage(url, name, locals, alias) {
    log.debug('Render URL page %s', name);
    return this.storageManager.writeHtmlForUrl(
      renderTemplate('url/summary/' + name, locals),
      name + '.html',
      url,
      alias
    );
  }

  async _renderUrlRunPage(url, name, locals, alias) {
    log.debug('Render URL run page %s', name);
    return this.storageManager.writeHtmlForUrl(
      renderTemplate('url/iteration/index', locals),
      name + '.html',
      url,
      alias
    );
  }

  async _renderMetricSummaryPage(url, name, locals, alias) {
    log.debug('Render URL metric page %s', name);
    return this.storageManager.writeHtmlForUrl(
      renderTemplate('url/summary/metrics/index', locals),
      name + '.html',
      url,
      alias
    );
  }

  async _renderSummaryPage(name, locals) {
    log.debug('Render summary page %s', name);

    return this.storageManager.writeHtml(
      renderTemplate(name, locals),
      name + '.html'
    );
  }
}
