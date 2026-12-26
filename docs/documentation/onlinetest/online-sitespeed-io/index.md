---
layout: default
title: How online.sitespeed.io is set up
description: "What online.sitespeed.io runs, what you can test there, where the tests run and how long we keep the results."
keywords: onlinetest, online.sitespeed.io, test server, documentation, web performance
author: Peter Hedenskog
nav: documentation
image: https://www.sitespeed.io/img/sitespeed-2.0-twitter.png
twitterdescription: "What online.sitespeed.io runs, what you can test there, where the tests run and how long we keep the results."
---

# How online.sitespeed.io is set up
{:.no_toc}

{:toc}

## Why we run it
[online.sitespeed.io](https://online.sitespeed.io) is our own install of [onlinetest](/documentation/onlinetest/). We run it for three reasons:

* We test the newest sitespeed.io on real pages every day, before we release it. A bug that only shows on a real page shows up here first.
* You can try sitespeed.io and onlinetest without installing anything.
* You can see what a test result looks like before you set up your own server.

It is a test server, not a service you can depend on. It can be slow, stop for an update, or change without notice.

## What it runs
* **sitespeed.io:** the newest, not yet released version (the `main` branch). The server gets the newest build every night, after the running tests are done. So a test can have a new metric or a new part of the result page before it is in a release, and sometimes a bug that we have not found yet.
* **onlinetest:** the newest release.
* **Browsers:** the browsers in the sitespeed.io Docker image of that night.

## What you can test
Anyone can use the server, so it has limits:

* You can test any page, but you must sign in with a GitHub account that is at least 30 days old before you add a test. Do not test sites with adult content, gambling or malware, because everybody with the link can see the results. Peter Hedenskog, who runs the server, can remove a test at any time, without giving a reason.
* A test has at most 3 runs.
* Scripting tests and command line options are turned off.
* At most 30 tests can wait in the queue. When the queue is full, try again later.
* The API needs an API key.

With the *Cookie banner* choice you can [accept or reject the cookie banner](/documentation/onlinetest/#cookie-banner) before the test, to test the page that a returning visitor sees.

On the *Replay* tab you can test against a [WebPageReplay](/documentation/onlinetest/#test-against-a-recording-webpagereplay) recording of the page. A replay takes away most of the noise from the network and the server, so it is easier to see a change in the page itself.

Each test also collects more than a plain sitespeed.io test: the CPU time of the main thread and of third-party scripts (`--cpu`), the visual elements on the page, the console log of the browser, and the frame diffs that show what changed between two video frames. Chrome User Experience Report data is off; you can turn it on for a test.

## Where the tests run
The server and the testrunner for the tests you add run on one machine at Hetzner in Helsinki, Finland. The same machine also runs [dashboard.sitespeed.io](https://dashboard.sitespeed.io) (Grafana and Graphite), so the numbers can vary more than on a machine that only runs tests. Keep that in mind when you compare two tests, and use more runs and the [Compare](/documentation/sitespeed.io/compare/) tab instead of one run.

You can follow the server on the public [onlinetest dashboard](https://dashboard.sitespeed.io/d/onlinetest-server): the tests in the queue, how long they wait and how long they take.

## The monitoring tests for dashboard.sitespeed.io
The tests behind [dashboard.sitespeed.io](https://dashboard.sitespeed.io) also go through online.sitespeed.io. It is the same setup we suggest when you want to use onlinetest for monitoring: one server that takes the tests, and test machines that only run tests.

* **What sends the tests:** a loop in the [dashboard.sitespeed.io repository](https://github.com/sitespeedio/dashboard.sitespeed.io) (`run.sh`, started again by systemd if it stops). For each page it runs the sitespeed.io Docker container with `--api.hostname online.sitespeed.io --api.location monitoring` and an API key. The container only sends the test and waits for the result.
* **Where they run:** the location `monitoring` only takes tests from the API, so you cannot choose it in the web GUI. Its testrunner is on a server of its own (an Intel Core i7-7700 with 4 cores) that runs one test at a time and nothing else, so the numbers are more stable than for the tests that you add.
* **What they test:** pages on Wikipedia and sitespeed.io in Chrome and Firefox on desktop, in Chrome with an emulated mobile phone, a script that logs in to Wikipedia, and a few pages against a [WebPageReplay](/documentation/onlinetest/#test-against-a-recording-webpagereplay) recording. A test has 5 runs on throttled 4g, and a replay test has 11 runs. The configuration files are in the repository.
* **The secrets stay on the test machine:** the Graphite address and password and the upload settings are in a configuration file on the testrunner (`SITESPEEDIO_API_CONFIG_FILE`), not in the test. The API never sees them.
* **Where the results go:** the metrics go to Graphite and show in the Grafana dashboards on dashboard.sitespeed.io, and the result pages go to data.sitespeed.io.
* **How we find regressions:** the [trend](/documentation/sitespeed.io/compare/#find-regressions-over-time) of each page compares the last 4 tests with the 28 before, for Largest Contentful Paint, First Contentful Paint, Cumulative Layout Shift and the size of the first-party JavaScript. The WebPageReplay tests also compare each test with a baseline that is saved again every weekend. Grafana alerts when a page gets slower.

The monitoring tests use the same unreleased sitespeed.io as the tests you add, but the test machine gets the newest build when a round of tests is done, not every night. So a change in sitespeed.io shows up on dashboard.sitespeed.io within a few hours, and that is often how we find a bug before a release.

## Your results are public
Anyone with the link can open a result on online.sitespeed.io. Search shows you only the tests that you added, and the monitoring tests for dashboard.sitespeed.io, but a link to a result is not a secret. Do not test a page that has something secret in the URL.

We save your GitHub user name with each test that you add, and delete it with the test.

We keep a test and its result for 7 days, and then we delete them. Save the HAR file or the result page if you want to keep it.

The result pages are on their own domain, onlinedata.sitespeed.io, and the browser runs them in a sandbox, so a result page cannot reach online.sitespeed.io.

online.sitespeed.io does not use tracking or third-party scripts, the same as the rest of [our sites](/privacy-policy/).

## Who pays for it
We pay for the servers ourselves. If you use online.sitespeed.io or any other sitespeed.io tool, [support us on Open Collective](https://opencollective.com/sitespeedio): with more money we can add servers and test locations.

## Found a bug?
* Something wrong in a test result (a metric, the result page, the Coach): [open an issue for sitespeed.io](https://github.com/sitespeedio/sitespeed.io/issues/new/choose).
* Something wrong with the web GUI, the search or the queue: [open an issue for onlinetest](https://github.com/sitespeedio/onlinetest/issues/new).

Add the link to the result: we keep it for 7 days, so we can look at the same test.

## Run your own
To test your own web site, or to test more often, set up your own server. See [Try it on your own machine](/documentation/onlinetest/#try-it-on-your-own-machine) and [Deploy on a server](/documentation/onlinetest/#deploy-on-a-server).
