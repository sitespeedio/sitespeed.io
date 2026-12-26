---
layout: default
title: Try sitespeed.io online
description: You can now run a sitespeed.io test from your browser on online.sitespeed.io, with the newest sitespeed.io and the full report, without installing anything.
authorimage: /img/aboutus/peter.jpg
intro: You can now run a sitespeed.io test from your browser on online.sitespeed.io. You get the newest, not yet released sitespeed.io and the full HTML report, and you do not need to install anything.
keywords: sitespeed.io, onlinetest, online.sitespeed.io, webperf
image: https://www.sitespeed.io/img/8bit.png
nav: blog
---

# Try sitespeed.io online

**Update, 26 December 2026:** you can now test any page on online.sitespeed.io. Before you add a test, you sign in with a GitHub account that is at least 30 days old, and search shows you the tests that you added. The limits on which sites you can test, below, are gone. Read [how online.sitespeed.io is set up]({{site.baseurl}}/documentation/onlinetest/online-sitespeed-io/) for how it works now.

For years, the first step with sitespeed.io has been to install Docker or Node.js. That is fine for developers but for managers it's been a little bit hard. So now you can try it in your browser: go to [online.sitespeed.io](https://online.sitespeed.io), add a URL, and in a minute or two you get the sitespeed.io report. There's a couple of domains you can test.

![The start page of online.sitespeed.io]({{site.baseurl}}/img/onlinestartscreen.png)
{: .img-thumbnail}

## What you get

You get the same HTML report as when you run sitespeed.io yourself, and each test collects more than a plain test:

* Google Web Vitals, a video of the page and the filmstrip, so you can see what the user saw and when.
* The waterfall, with the long tasks of the main thread under the requests. Click a long task and you get to the CPU tab, where each long task has the scripts that ran and how much time went to style and layout.
* The CPU time of the main thread and of third-party scripts (`--cpu`).
* The Largest Contentful Paint element and the layout shifts drawn on the video frames, so you can see which element it is.
* The Coach, with advice on how to make the page faster and the quality of the page.

You can test in Chrome, Firefox and Edge, on desktop or as an emulated phone, with different connectivity. On the *Replay* tab you can test against a [WebPageReplay]({{site.baseurl}}/documentation/sitespeed.io/webpagereplay/) recording of the page: that takes away most of the noise from the network and the server, so a change to the page itself is easier to see. On the search page you can tick two tests and compare them.

## The newest sitespeed.io, before it is released

online.sitespeed.io runs the newest, not yet released sitespeed.io (the `main` branch), updated every night. So you see new things in the report before they are in a release. It also works the other way around: we see bugs on real pages before you get them in a release. The tests behind [dashboard.sitespeed.io](https://dashboard.sitespeed.io) also go through online.sitespeed.io, so a new sitespeed.io is tested on real pages every few hours.

## What you can test

Anyone can use the server, so it only tests the sites that we have added: today sitespeed.io, wikipedia.org, mozilla.org and firefox.com, and their subdomains. The start page lists them under *Which sites can I test?*.

Want to test your own site? [Ask us to add it](https://github.com/sitespeedio/onlinetest/issues/new?template=add-domain.yml) and tell us what you want to test. Everybody can see the results, so we do not add sites with adult content, gambling or malware, and I decide which sites to add.

There are some other limits: a test has at most 3 runs, scripting tests and command line options are turned off, and we keep the results for 7 days. Read [how online.sitespeed.io is set up]({{site.baseurl}}/documentation/onlinetest/online-sitespeed-io/) for all the details: where the tests run, who can see the results and how long we keep them.

## Help us run it

We pay for the servers ourselves. If you like online.sitespeed.io, [support us on Open Collective](https://opencollective.com/sitespeedio): with more money we can add servers and test more sites. A company can also [support a test location]({{site.baseurl}}/sponsor/#support-a-test-location): a location of its own, that can test more sites, with the name of the company on it.

## Run your own

online.sitespeed.io is our own install of [onlinetest]({{site.baseurl}}/documentation/onlinetest/), and you can run the same thing yourself: a web GUI and an API that send tests to your own test machines. Then you decide which sites you can test, how many runs a test has and how long you keep the results.

If you find a bug, [open an issue](https://github.com/sitespeedio/onlinetest/issues/new) and add the link to the result.

/Peter
