---
layout: default
title: Test the page and not the cookie dialog
description: With --consent, sitespeed.io accepts or rejects the cookie consent before the test, so you measure the page that a returning visitor sees.
authorimage: /img/aboutus/peter.jpg
intro: Most sites in Europe show a cookie consent dialog on the first visit, and each sitespeed.io run starts with a new browser. So you measured the dialog. With --consent accept or --consent reject, sitespeed.io gives the consent before the test.
keywords: sitespeed.io, browsertime, cookie consent, gdpr, webperf
image: https://www.sitespeed.io/img/8bit.png
nav: blog
---

# Test the page and not the cookie dialog

Each sitespeed.io run starts with a new browser, without cookies. For a site in Europe that means that the first thing the browser shows is often a cookie consent dialog. When I counted on 99 Swedish sites, 46 of them had a consent platform. So the test measured a first visit with the dialog:

* The video and the screenshots show the dialog on top of the page, and the dialog can be the largest paint of the page.
* The page loads fewer third parties, because most of them wait for the consent. A returning visitor that has accepted gets them all: on one site we tested, the page had 110 requests without consent and 149 with it.

That is a real view of the page, but it is the view of a user that has never been there before. Most of your users have already answered the dialog.

You could give the consent in a script, with the cookie name of your consent platform or a click on the right button. But you had to find the cookie name or the selector for each site, and it broke when the site changed its dialog.

## --consent accept and --consent reject

In sitespeed.io 44.5.0 and later you can add `--consent accept` or `--consent reject`:

~~~bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:44.6.0 https://www.example.com/ --consent accept
~~~

Before each run, the browser loads the URL and gives the consent. Then it clears the cache but keeps the cookies, goes to a blank page, and tests the URL. So you measure the page with the consent and a cold cache, and the extra page load is not part of the metrics.

The log tells what happened:

~~~
INFO: Give cookie consent (accept) on https://www.example.com/
INFO: Gave cookie consent (accept) with the Cookiebot API
~~~

Use `accept` to measure the page with all the third parties that the consent turns on. Use `reject` to measure what a visitor that says no gets. It is interesting to test both: the difference is the cost of the third parties that need consent.

## How does it find the dialog?

There is no standard way to give consent, so Browsertime tries three things:

1. **The API of the consent platform.** OneTrust, Didomi, Cookiebot, Usercentrics and Cookie Information have a JavaScript API to accept or reject all. That is the most stable way, because it does not depend on how the dialog looks.
2. **The button of the consent platform.** Complianz, CookieYes, Consentmanager, TrustArc, Quantcast and Google Funding Choices (and the platforms above) have known ids or classes on their buttons. Browsertime also looks in open shadow roots, and in iframes, where for example Sourcepoint shows its dialog.
3. **A button with a common text.** If nothing else works, it clicks a button with a text like *Accept all*, *Decline*, *Only necessary*, *Godkänn alla*, *Avvisa alla*, *Alle akzeptieren* or *Tout refuser*, in English, Swedish, German or French. That is how it handles CookieTractor, Termly, SureCookie and many WordPress plugins.

Many dialogs show after the page has loaded, so it tries for up to 5 seconds. We tested it on 19 sites with different consent platforms, and it gave the consent on all of them, with accept and with reject.

If your site has a dialog that Browsertime does not know, the log says `Found no cookie consent` and the test runs as before. Then [create an issue](https://github.com/sitespeedio/browsertime/issues/new) with the URL, and we can add it.

## In a script

`--consent` works when you test a URL. In a script you decide where the consent goes, so there are two new commands: `commands.consent.accept()` and `commands.consent.reject()`.

~~~javascript
export default async function (context, commands) {
  await commands.navigate('https://www.example.com/');
  await commands.consent.accept();
  // Measure with a cold cache, but keep the consent cookies
  await commands.cache.clearKeepCookies();
  // Leave the page, so the video does not start with the page that is open
  await commands.navigate('about:blank');
  return commands.measure.start('https://www.example.com/');
};
~~~

## Things to know

* It works in Chrome, Edge and Firefox (Firefox in sitespeed.io 44.6.0 and later), because they can clear the cache and keep the cookies. Safari can not.
* Each run loads the page one extra time, so the test takes longer.
* It closes consent dialogs, not other dialogs. A language or country chooser stays.

Read more in the documentation for [--consent]({{site.baseurl}}/documentation/sitespeed.io/browsers/#accept-or-reject-the-cookie-consent) and for [consent in scripts]({{site.baseurl}}/documentation/sitespeed.io/scripting/cookies-and-consent/).

/Peter
