---
layout: default
title: Collect Google Web Vitals
description: Get Google Web Vitals using sitespeed.io, crux and other tools.
keywords: google, web, vitals
nav: documentation
category: sitespeed.io
image: https://www.sitespeed.io/img/sitespeed-2.0-twitter.png
twitterdescription: Get Google Web Vital metrics.
---
[Documentation](/documentation/sitespeed.io/) / Google Web Vitals

# Google Web Vitals
{:.no_toc}

{:toc}

## Using sitespeed.io
If you use Chrome/Edge, Google Web Vital metrics are collected automatically.

### First Contentful Paint (FCP)

To see when the first contentful paint happens you should record a video and use visual metrics ```--video --visualMetrics```. Then you can go to the filmstrip or video view to see when the first content is painted on the screen.

![First contentful paint]({{site.baseurl}}/img/filmstrip-ls.jpg)
{: .img-thumbnail}

To collect the metric first contentful paint we use the [Paint Timing API](https://w3c.github.io/paint-timing/).

### Largest Contentful Paint (LCP)

Go to the metrics tab and scroll down to the Largest Contentful Paint metrics. When you record a video (the default in Docker), you see the last frame of the video with a box around the LCP element. Without a video, you see a screenshot where the largest element is highlighted in red.

![Largest contentful paint]({{site.baseurl}}/img/lcp-result.png){:loading="lazy"}
{: .img-thumbnail}

The frame comes from the video, so it shows the page as the video does. The screenshot is taken a moment after the video, so a banner that shows in between can be in the screenshot but not in the video. The screenshot is generated after the page has finished loading. If the largest contentful element has been removed from the screen by that time, you will not see any highlight in the screenshot. You can instead use the information in the table to the left to identify the element.

If you have a hard time identifying the element in the screenshot, you can change the colour of the highlighting with `--browsertime.screenshotLCPColor blue`.

Chrome keeps looking for a larger element until the user interacts with the page, also after sitespeed.io has stopped the video. A banner that shows seconds after the page looked done can then be the LCP element, while the video never shows it. When the LCP comes after the last visual change in the video, the LCP card says so, names the element, and also shows the largest paint that the video covers. On Wikipedia, a donation banner that shows after 10 seconds gave an LCP of 10.4 seconds, while the article was painted after 1.3 seconds. Real users who scroll before the banner shows do not get it as their LCP, because Chrome stops looking at the first input.


In the [waterfall](/documentation/sitespeed.io/waterfall/), the dashed green line marks the largest contentful paint, so you can see which requests finished before it.
### Cumulative Layout Shift (CLS)

The [layout shift API](https://wicg.github.io/layout-instability/) helps you find the DOM elements that shift on the screen and degrade the user experience.

The *Cumulative Layout Shift* section on the *Metrics* tab groups the shifts in bursts: shifts less than 250 ms apart come from the same change on the page, for example a banner that animates in over many frames. Each burst shows when it happened, how many shifts it had, its share of the CLS and the elements that moved. The verdict at the top names the burst that gives most of the CLS. When an element in it changed size, the report names it as the likely cause. When no element changed size, it tells you how far the content moved, because something above or before it took that room.

When you record a video (the default in Docker), the section also shows the video frames just before and just after the worst burst. Dashed boxes show where the elements were before the burst and solid boxes where they were after it, so you see the page at the moment it moved, also the element that pushed the others. Each box has a number, and the list below the frames names each element and tells if it changed size or how far it moved. The likely cause is number 1.

sitespeed.io reads the layout shifts a few seconds after it stops the video, and on a slow device it can be more. A shift in that time, for example a banner that shows late, counts in the CLS but is not in the video or the filmstrip, so there are no frames for it. The section then says that the shift came after the last change in the video. On the Wikipedia mobile page, a donation banner at 15 seconds gave a CLS of 0.56, while the video ended at 7.7 seconds.

If the elements are still in the viewport after the page has finished loading, we also highlight them in a screenshot: a dashed box where each element was before it moved and a solid box where it was after. By default all elements that moved by 0.01 or more in total are highlighted. You can change that with `--browsertime.screenshotLSLimit`. That can help you if you have a lot of elements that shift. Say that you want to highlight only elements with a value higher than 0.1, then add `--browsertime.screenshotLSLimit 0.1` to your run settings.

![Layout Shift]({{site.baseurl}}/img/ls-result.png){:loading="lazy"}
{: .img-thumbnail}

You can also change the colour of the highlight: `--browsertime.screenshotLSColor blue`

Remember that the API points out the element that has shifted, not the element that actually pushed the other element.

### Interaction to Next Paint (INP)

INP is the Core Web Vital for responsiveness — it measures the latency of every user interaction with the page and reports the worst (or near-worst) one. To get INP you need to actually interact with the page, which means [scripting](/documentation/sitespeed.io/scripting/). Once interactions happen, sitespeed.io collects INP via the [Event Timing API](https://w3c.github.io/event-timing/) and surfaces it on the metrics tab next to LCP and CLS.

INP ends at the next paint after the interaction, but the content that the interaction shows, like a new list or an opened menu, can paint later. In Chrome the INP card also shows when the largest content that the interaction painted was on the screen, and which element it was ([Interaction Contentful Paint](https://github.com/WICG/soft-navigations)). Content that paints later, for example an image that loads after the interaction or an element added by a `setTimeout`, is not counted for the interaction.

### Total Blocking Time (TBT) / First Input Delay
Total blocking time is harder to measure: it really depends on what CPU you use when you run your tests (test on real mobile phones!). Total blocking time uses the [Long Tasks API](https://w3c.github.io/longtasks/) to get long-running tasks. The API has very limited support for showing what causes the long tasks. Note that INP has replaced FID as a Core Web Vital — TBT remains a useful lab proxy when you can't drive interactions in scripting.

The best way to get valuable information is to use `--cpu` to get the Chrome trace log to download and drag and drop into the performance tab of DevTools in Chrome. If you need a deeper trace log (with more information) you can add extra trace categories to the tracelog. The CPU profiler does that: `--browsertime.chrome.traceCategory disabled-by-default-v8.cpu_profiler`.

### Calibrating metrics against CrUX 75 percentile
Using the [Chrome User Experience plugin](/documentation/sitespeed.io/crux/) you can get the metrics of what your users are experiencing, and you can use those values to try to calibrate the metrics you get out of sitespeed.io.

It can be hard though, since in the real world people use a lot of different devices with different CPUs, many different connectivities, and so on. The easiest thing to calibrate is to have the same first contentful paint in your sitespeed.io test as in your Chrome user experience data. Do that by increasing/decreasing the connectivity until you have approximately the same values.

### Budget

You can easily run your [budget tests](/documentation/sitespeed.io/performance-budget/) against Google Web Vitals. First create a budget configuration file.

~~~json
{
  "budget": {
    "googleWebVitals": {
      "firstContentfulPaint": 500,
      "largestContentfulPaint": 1200,
      "totalBlockingTime": 200,
      "cumulativeLayoutShift": 0
    }
  }
}
~~~

And then run:

~~~bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} --budget.configPath budget.json https://www.sitespeed.io/
~~~


### Metrics in Graphite and Grafana

Our pre-made dashboards include Google Web Vitals where you can see latest metrics and trends compared to last week.

![Google Web Vitals trends]({{site.baseurl}}/img/Google-Web-Vitals-trends.png){:loading="lazy"}
{: .img-thumbnail}



### Bug reports
If you don't get the correct metrics, it could either be a bug in the browser API or in sitespeed.io.

To verify and check that the metrics seem to be correct, you can load your page in Chrome and then copy/paste the following snippets into the console and look at the console log. That is useful if you want to [file a bug for Chrome](https://bugs.chromium.org/p/chromium/issues/entry).


To get the first contentful paint:

~~~javascript
(function() {
    const entries = window.performance.getEntriesByType('paint');
    for (const entry of entries) {
        console.log(entry);
    }
})();
~~~

To get the largest contentful paint element:

~~~javascript
(function() {
const observer = new PerformanceObserver(list => {});
  observer.observe({ type: 'largest-contentful-paint', buffered: true });
  const entries = observer.takeRecords();
  if (entries.length > 0) {
    const largestEntry = entries[entries.length - 1];
    console.log(largestEntry);
  }
})();
~~~

To get the layout shift information you can run:

~~~javascript
(function() {
const observer = new PerformanceObserver(list => {});
  observer.observe({ type: 'layout-shift', buffered: true });
  const entries = observer.takeRecords();
   for (let entry of entries) {
    if (entry.hadRecentInput) {
      continue;
    } 
    console.log(entry);
  }
})();
~~~


And to get the long tasks you can use:

~~~javascript
(function() {
const observer = new PerformanceObserver(list => {});
  observer.observe({ type: 'longtask', buffered: true });
  const entries = observer.takeRecords();
   for (let entry of entries) {
    console.log(entry);
  }
})();
~~~

If you suspect the bug is in sitespeed.io, please [file an issue in sitespeed.io](https://github.com/sitespeedio/sitespeed.io/issues).

## Using CrUX
Sitespeed.io comes with a [Chrome User Experience plugin](/documentation/sitespeed.io/crux/). That makes it easy to get the metrics that Google collects from your users. You can compare them with the ones you get from sitespeed.io.

Sending the CrUX data to Graphite, you can see metrics both per URL and per origin.

![Crux]({{site.baseurl}}/img/crux-google-web-vitals.png){:loading="lazy"}
{: .img-thumbnail}

Go to the [CrUX documentation](/documentation/sitespeed.io/crux/) on how to set it up.

## Using Lighthouse
Use the [Lighthouse plugin](/documentation/sitespeed.io/lighthouse/) to run Lighthouse from sitespeed.io and collect Google Web Vitals.