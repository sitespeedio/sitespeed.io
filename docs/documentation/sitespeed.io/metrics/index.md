---
layout: default
title: Metrics collected by sitespeed.io
description: Here are the metrics we collect by sitespeed.io and how they are defined.
keywords: metrics
nav: documentation
category: sitespeed.io
image: https://www.sitespeed.io/img/sitespeed-2.0-twitter.png
twitterdescription: Here are the metrics we collect by sitespeed.io and how they are defined.
---

[Documentation](/documentation/sitespeed.io/) / Metrics

# Metrics
{:.no_toc}

We collect a lot of metrics in sitespeed.io and not all of them are super easy to understand.

{:toc}

## Visual Metrics
Visual Metrics are metrics calculated from screenshots/video of the browser's screen. We use the library [Visual Metrics](https://github.com/WPO-Foundation/visualmetrics) to do that.

### Speed Index
The Speed Index is the average time at which visible parts of the page are displayed. It is expressed in milliseconds and depends on the size of the viewport. It was created by Pat Meenan and you can check out the [full documentation](https://sites.google.com/a/webpagetest.org/docs/using-webpagetest/metrics/speed-index).

### Contentful Speed Index
This metric was developed by Bas Schouten at Mozilla and uses edge detection to calculate the amount of "content" that is visible on each frame. It was designed for two main purposes: to have a good metric for measuring the amount of text that is visible, and to design a metric that is not easily fooled by the pop-up splash/login screens that commonly occur at the end of a page load. These can often disturb the Speed Index numbers since the last frame, used as the reference, is not accurate.

### First Visual Change
The time when something is first painted within the viewport.

### Visual Complete 85%
When the page is visually complete to 85% (or more).

### Visual Complete 95%
When the page is visually complete to 95% (or more).

### Visual Complete 99%
When the page is visually complete to 99% (or more).

### Last Visual Change
The time when something last changes within the viewport.
A very small change counts too, for example an icon that changes a few pixels long after the page looked done. Use [frame diffs](../video/#frame-diffs-and-the-visual-instability-heatmap) to see how large the last change was.

### Last Large Visual Change
The time of the last change that covered at least 1% of the viewport. A small change that never stops, like a blinking cursor or a pulsing dot, sets Last Visual Change at the end of the recording. This metric shows when the page stopped changing in a way you notice. On a page without such changes it is the same as Last Visual Change. It needs browsertime 29.8.0 or later.

### Largest Image
The time when the largest image within the viewport has finished painting at its final position on the screen.

### Heading
The time when the largest H1 heading within the viewport has finished painting at its final position on the screen.

### Logo
The time when the logo (configured with `--scriptInput.visualElements`) within the viewport has finished painting at its final position on the screen.

## CPU Metrics
If you use Chrome when you test, you can [enable collecting metrics](/documentation/sitespeed.io/cpu/) about what the CPU is doing while your page is loading.

### First Input Delay
First Input Delay measures the time from when a user first interacts with your site (when they click a link, tap on a button etc) to the time when the browser is actually able to respond to that interaction. You need to [use scripting](/documentation/sitespeed.io/scripting/#measuring-first-input-delay---fid) to actively do something with the page for this metric to be collected.

### Total Blocking Time
The blocking time of a given long task is its duration in excess of 50 ms (or the time you have configured with <code>--browsertime.minLongTaskLength</code>). And the total blocking time for a page is the sum of the blocking time for each long task that happens after first contentful paint.

### Max Potential First Input Delay
The worst-case First Input Delay that your users might experience during load. This is calculated using CPU long tasks that happen after first contentful paint.

### Total amount of Long Tasks
The total number of CPU Long Tasks that happen on the page, from the start of the measurement until the end.

### Total time spent in Long Tasks
The total time spent in CPU Long Tasks that happen on the page, from the start of the measurement until the end.

## Coach scores
The [Coach](/documentation/coach/) helps you find issues with your web page.

### Overall score
The average combined performance, privacy, accessibility and best practices score from the Coach. If the score is 100 you are doing fantastic, there's no more you can do here.

### Performance score
The Coach knows a lot about performance best practices and matches your pages against them.

### Accessibility score
Make sure your site is accessible and usable for everyone. You should also look into the [Axe metrics](#axe).

### Web Best Practice score
You want your page to follow web best practices, and the Coach helps you with that. Making sure your page is set up for search engines, has a good URL structure, and more.

## Browser metrics
Modern browsers have many APIs that can deliver useful metrics to you.

### BackEndTime
The time it takes for the network and the server to generate and start sending the HTML. Collected using the Navigation Timing API with the definition: responseStart - navigationStart. This is TTFB (Time To First Byte).

### FrontEndTime
The time it takes for the browser to parse and create the page. Collected using the Navigation Timing API with the definition: loadEventStart - responseEnd.

### DOMContentLoadedTime
The time the browser takes to parse the document and execute deferred and parser-inserted scripts, including the network time from the user's location to your server. Collected using the Navigation Timing API with the definition: domContentLoadedEventStart - navigationStart.

### DOMInteractiveTime
The time the browser takes to parse the document, including the network time from the user's location to your server. Collected using the Navigation Timing API with the definition: domInteractive - navigationStart.

### DomainLookupTime
The time it takes to do the DNS lookup. Collected using the Navigation Timing API with the definition: domainLookupEnd - domainLookupStart.

### PageDownloadTime
How long it takes to download the page (the HTML). Collected using the Navigation Timing API with the definition: responseEnd - responseStart.

### PageLoadTime
The time it takes for the page to load, from initiation of the page view (e.g., a click on a page link) to load completion in the browser. Important: this is only relevant for some pages, depending on how your page is built. Collected using the Navigation Timing API with the definition: loadEventStart - navigationStart.

### RedirectionTime
Time spent on redirects. Collected using the Navigation Timing API with the definition: fetchStart - navigationStart.

### ServerConnectionTime
How long it takes to connect to the server. Collected using the Navigation Timing API with the definition: connectEnd - connectStart.

### ServerResponseTime
The time it takes for the server to send the response. Collected using the Navigation Timing API with the definition: responseEnd - requestStart.

### FirstPaint
This is when the first paint happens on the screen. In Firefox we use *timeToNonBlankPaint* (that is behind a Firefox preference).

### First Contentful Paint
First Contentful Paint (FCP) measures the time from navigation to the time when the browser renders the first bit of content from the DOM.

### Largest Contentful Paint
The Largest Contentful Paint (LCP) metric reports the render time of the largest content element visible in the viewport.

### Element timings
Measure when specific elements appear on the screen. To get this metric you need to annotate your HTML element with the attribute **elementtiming**.

### Container timings
Measure when a part of your page, for example a product list or a header with its images and text, appears on the screen. Add the attribute **containertiming** with a name to the element that holds the part: `<section containertiming="product-list">`. You get the first render (when something in the container painted the first time), the last render (when the last part of it painted) and the painted area. It is not on by default in any browser yet: in Chrome use `--chrome.args enable-blink-features=ContainerTiming` and in Firefox `--firefox.preference dom.enable_container_timing:true`. A browser that does not support it gives no container timings.

### Cumulative Layout Shift
Cumulative Layout Shift (CLS) measures the sum total of individual layout shift scores for unexpected layout shifts that occur during the maximum session window with a 1-second gap, capped at 5 seconds. This is a Chrome-only metric. [Read how the CLS metric changed last year](https://web.dev/evolving-cls/).

### Time To DOM Content Flushed
Internal Firefox metric, activated by setting the preference **dom.performance.time_to_dom_content_flushed.enabled** to true.

### Time To Contentful Paint
Firefox implementation of First Contentful Paint. Activated by setting the preference
**dom.performance.time_to_contentful_paint.enabled** to true.

### Time To First Interactive
Firefox implementation of Time To First Interactive. Activated by setting the preference **dom.performance.time_to_first_interactive.enabled** to true.

### Load Event End
The time when the load event of the current document is completed.

### Fully Loaded
The time when all assets on the page are downloaded. The value comes from the latest response in the HAR file.

### RUM-SpeedIndex
A browser version also created by Pat Meenan that calculates the SpeedIndex measurements using Resource Timings. It is not as perfect as Speed Index but a good start.

## Page metrics
Your page is built by HTML, CSS, JavaScript, images, fonts and more. The page metrics lets you know how many requests you do and the size of them.

### Transfer size
The transfer size is the size of the response over the wire. That means if you compress your response, it will show up here.

### Content Size
The content size is the total uncompressed size of your response.

### Requests
You can also see the total number of requests and requests per type.

## Axe
Axe is an [accessibility engine for automated Web UI testing](/documentation/sitespeed.io/axe/).

### Critical Axe violations
The number of critical accessibility violations on your page found by Axe. A critical violation means you should fix it now.

### Serious Axe violations
The number of serious accessibility violations on your page found by Axe. A serious violation means you should fix it now.

### Minor Axe violations
The number of minor accessibility violations on your page found by Axe.

### Moderate Axe violations
The number of moderate accessibility violations on your page found by Axe.
