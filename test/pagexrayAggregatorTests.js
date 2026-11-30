import test from 'ava';

import { PageXrayAggregator } from '../lib/plugins/pagexray/pagexrayAggregator.js';

function run(thirdPartyJavaScript, svg) {
  const contentTypes = {
    javascript: { requests: 2, transferSize: 3000, contentSize: 9000 }
  };
  if (svg) {
    contentTypes.svg = { requests: 1, transferSize: svg, contentSize: svg };
  }
  return {
    url: 'https://www.sitespeed.io/',
    requests: 3,
    transferSize: 4000,
    contentSize: 10_000,
    contentTypes,
    responseCodes: {},
    domains: {},
    cookies: 0,
    assets: [],
    firstParty: {
      requests: 2,
      transferSize: 2000,
      contentSize: 6000,
      contentTypes: {
        javascript: { requests: 1, transferSize: 2000, contentSize: 6000 },
        ...(svg && { svg: contentTypes.svg })
      }
    },
    thirdParty: {
      requests: 1,
      transferSize: thirdPartyJavaScript,
      contentSize: 3000,
      contentTypes: {
        javascript: {
          requests: 1,
          transferSize: thirdPartyJavaScript,
          contentSize: 3000
        }
      }
    }
  };
}

test('The medians have first- and third-party content types', t => {
  const aggregator = new PageXrayAggregator();
  aggregator.addToAggregate([run(1000, 400)], 'www.sitespeed.io');
  aggregator.addToAggregate([run(3000)], 'www.sitespeed.io');
  const statistics = aggregator.summarizePerUrl('https://www.sitespeed.io/');
  t.is(statistics.thirdParty.contentTypes.javascript.transferSize.median, 2000);
  t.is(statistics.thirdParty.transferSize.median, 2000);
  t.is(statistics.firstParty.contentTypes.javascript.transferSize.median, 2000);
  // Like the content types of the whole page: only the runs with svg count
  t.is(statistics.firstParty.contentTypes.svg.transferSize.median, 400);
  // The page had svg and the third party had none
  t.is(statistics.thirdParty.contentTypes.svg.requests.median, 0);
});

test('The summary of all pages does not change', t => {
  const aggregator = new PageXrayAggregator();
  aggregator.addToAggregate([run(1000)], 'www.sitespeed.io');
  const summary = aggregator.summarize();
  t.is(summary.total.thirdParty.transferSize.median, 1000);
  t.is(summary.total.thirdParty.contentTypes, undefined);
});
