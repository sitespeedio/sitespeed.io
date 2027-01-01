---
layout: default
title: Use Firefox, Chrome, Edge, Safari or Chrome/Firefox on Android to collect metrics.
description: You can use Firefox, Chrome, Edge, Safari and Chrome/Firefox on Android to collect metrics. You need to make sure you have a set connectivity when you test, and you do that with Docker networks or throttle.
keywords: browsers, documentation, sitespeed.io, Firefox, Chrome, Safari
nav: documentation
category: sitespeed.io
image: https://www.sitespeed.io/img/sitespeed-2.0-twitter.png
twitterdescription: You can use Firefox, Safari, Chrome, Edge and Chrome/Firefox on Android to collect metrics.
---
[Documentation]({{site.baseurl}}/documentation/sitespeed.io/) / Browsers

# Browsers
{:.no_toc}

{:toc}

You can fetch timings, run your own JavaScript and record a video of the screen. The following browsers are supported: Firefox, Safari, Edge, Chrome, Chrome and Firefox on Android, and Safari on iOS over USB. If you run our Docker containers, we update the bundled Chrome/Firefox/Edge versions whenever we have verified the latest stable release works. Edge needs the corresponding MSEdgeDriver.

## Firefox
The latest version of Firefox should work out of the box, except on Linux when you run Firefox installed via Snap; then you need to [follow the workaround](https://github.com/mozilla/geckodriver/releases/tag/v0.31.0) by setting a TMPDIR that Geckodriver and Firefox will use.

### Firefox profile setup
At the moment we set up a new profile each time the browser runs. We set the profile's preferences like [this](https://github.com/sitespeedio/browsertime/blob/main/lib/firefox/settings/firefoxPreferences.js). We use Mozilla's [own configuration](https://searchfox.org/mozilla-central/source/testing/talos/talos/config.py) as default with some changes, plus some extra configuration for performance and privacy.

We try to disable all of Firefox's phone-home calls:
 * We disable [heartbeat](https://wiki.mozilla.org/Firefox/Shield/Heartbeat).
 * We disable the call to detectportal.firefox.com.
 * We turn off [telemetry](https://wiki.mozilla.org/Telemetry/Testing).
 * We turn on the call home for [safebrowsing](https://support.mozilla.org/en-US/kb/how-stop-firefox-making-automatic-connections).

For performance and deterministic reasons we disable the [Tracking protection](https://wiki.mozilla.org/Security/Tracking_protection). The problem with the current implementation of the Tracking protection is that it calls home (during a page load) to download the latest blacklist for scripts that should be disabled.

You can also [configure your own preferences](#set-your-own-firefox-preferences) for the profile.

You can set up your own profile with `--firefox.profileTemplate` and a profile template directory that will be cloned and used as the base of each profile each instance of Firefox is launched against.

### Collecting the HAR
To collect the HAR from Firefox we use [HAR Export trigger](https://github.com/devtools-html/har-export-trigger).

If for some reason you don't need the HAR you can disable it with ```--browsertime.skipHar```.

#### What to include in the HAR
If you use Firefox you can choose to include response bodies in the HAR file. The HAR file will be larger but it can make things easier to debug on your site.

You can choose what to include with
```--firefox.includeResponseBodies``` and choose between **none** (default), **all** (all response bodies for the types text/JS/CSS) or **html** (only save the body of the HTML response).

### Choosing Firefox version

Running Firefox on Mac OS X you can choose what version to run with sitespeed.io:

```--firefox``` will use stable, while ```--firefox.nightly```, ```--firefox.beta``` or ```--firefox.developer``` will choose between the others. Remember to install them first before you use them :)

If you run on Linux you need to set the full path to the binary:
```--firefox.binaryPath```

### Set your own Firefox preferences
Firefox preferences are all the preferences that you can set on your Firefox instance using **about:config**. Since we start with a fresh Firefox profile for each page load (except for some [defaults](#firefox-profile-setup)), we are not reusing the setup you have in your Firefox instance.

You set a preference by adding ```--firefox.preference``` with the format **key:value**. If you want to add multiple preferences, repeat ```--firefox.preference``` once per argument.


### Collect the MOZ HTTP log
You can turn on the [Firefox HTTP log](https://developer.mozilla.org/en-US/docs/Mozilla/Debugging/HTTP_logging) by adding ```--firefox.collectMozLog``` to your run. That can be useful if you want to file upstream issues with Mozilla.

It is set up with ```timestamp,nsHttp:5,cache2:5,nsSocketTransport:5,nsHostResolver:5``` and will create one HTTP log file per run.

### Accept insecure certificates
If you want to accept insecure certificates add ```--firefox.acceptInsecureCerts``` to your run.

### Collect CPU profile
You can collect all the good stuff from Firefox using the new Gecko Profiler. Enable it with ```--firefox.geckoProfiler``` and view the profile at [https://profiler.firefox.com](https://profiler.firefox.com). You can configure what to profile with ```--firefox.geckoProfilerParams.features``` and ```--firefox.geckoProfilerParams.threads```.

### Measure CPU power
Firefox can record how much energy the CPU uses while the page loads. It is part of the Gecko profiler, so you need to turn on the profiler with the *power* feature:

~~~bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} -b firefox --firefox.powerConsumption --firefox.geckoProfiler --firefox.geckoProfilerParams.features "js,stackwalk,leaf,power" https://www.sitespeed.io/
~~~

The median is shown as *Firefox CPU power* in the result. To show it as a column on the pages page, add `--html.pageSummaryMetrics cpu.powerConsumption`. You can also use it in a [budget](/documentation/sitespeed.io/performance-budget/).

Firefox records power only on hardware that it supports. In a virtual machine or a container on a machine without power counters, the log tells you that there are no power counters and no power is collected. The power of one page load is small, so test with many iterations and on the same machine if you compare runs.

### Record video
Firefox has a built-in way to record a video of the screen. That way you don't need to use FFmpeg. Enable it with:

```--firefox.windowRecorder --video```

### Run Firefox on Android
You can run Firefox on Android. If you use stable Firefox on your phone you can add ```-b firefox --android``` and it will be used.


### Add extra command line arguments to Firefox
If you need to pass extra command line arguments to the Firefox binary you can do that with ```--firefox.args```.

### More memory
When you run Firefox in Docker you should use `--shm-size 2g` to make sure Firefox gets enough shared memory (for Chrome we disabled the use of shm with --disable-dev-shm-usage).

~~~bash
docker run --shm-size 2g --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} https://www.sitespeed.io -b firefox
~~~

## Chrome
The latest version of Chrome should work out of the box. The latest stable [ChromeDriver](https://developer.chrome.com/docs/chromedriver) is bundled with sitespeed.io.

### Chrome setup
When we start Chrome it is set up with [these](https://github.com/sitespeedio/browsertime/blob/main/lib/chrome/webdriver/chromeOptions.js) command line switches.

### Add your own Chrome args
Chrome has a [long list](https://peter.sh/experiments/chromium-command-line-switches/) of command line switches you can use to make Chrome act differently from the default setup. You can add those switches to Chrome with ```--chrome.args``` (repeat the argument if you have multiple arguments).

When you add your command line switches, skip the leading dashes. For example: if you want to use ```--deterministic-fetch```, add it like ```--chrome.args deterministic-fetch```.

If you want to use it in the configuration file, you can just add each arg in an array. Here's an example for adding Chrome args from sitespeed.io:

~~~json
{
    "browsertime": {
        "chrome": {
            "args" : [
                "crash-test",
                "deterministic-fetch"
            ]
        }
    }
}
~~~

### Collect trace logs
 You can get the trace log from Chrome by adding ```--chrome.timeline```. Doing that, you will see how much time the CPU spends in different categories and get a trace log file that you can drag and drop into your DevTools timeline.

~~~bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} --chrome.timeline https://www.sitespeed.io/
~~~

You can also choose which Chrome trace categories you want to collect by adding ```--chrome.traceCategories``` to your parameters.

### Collect the console log
If you use Chrome you can collect everything that is logged to the console. You will see the result in the PageXray tab for each run, and if you have errors the number of errors is sent to Graphite/InfluxDB. Collect the console log by adding ```--chrome.collectConsoleLog```.

### Collect the net log
Collect Chrome's net log with ```--chrome.collectNetLog```. This is useful if you want to debug exactly what happens between Chrome and your web page. You will get one log file per run.

### Render blocking information
If you use Chrome/Chromium you can get render-blocking information (which requests block rendering). To get that from sitespeed.io you need the Chrome timeline (and we collect that by default). If you want to make sure it's enabled, turn it on with the flag ```--chrome.timeline``` or ```--cpu```.

You can see the blocking information in the [waterfall](/documentation/sitespeed.io/waterfall/). An orange circle with a cross marks each request that blocks rendering.
![Render-blocking requests in the waterfall]({{site.baseurl}}/img/waterfall-render-blocking.jpg){:loading="lazy"}
{: .img-thumbnail}

You can also see a summary on the Rendering tab (together with the video/filmstrip and the recalculate-style metrics). The tab opens with a verdict that says whether rendering was actually delayed and by what — the first byte, the blocking requests, or style and layout work. Blocking requests are the render-blocking ones and scripts that block the parser in the body: a script at the end of the body can hold up the first paint in one run and not in the next, depending on whether Chrome painted before it arrived. When the paint waited at least 100 ms for blocking requests after the document arrived, the verdict says so. The render-blocking requests card names each request (MediaWiki ResourceLoader load.php batches are named by their first module) and draws its download window on a timeline that ends at the last paint, so you can see what the paint waited for and what loaded after it. The document, the LCP resource and the latest web fonts join as quiet context rows — a font finishing after a paint is the classic reason text changed late. The timeline needs the run's HAR; without one (for example Safari) the card falls back to a plain table.
![Render blocking requests on the Rendering tab]({{site.baseurl}}/img/page-xray-blocking.jpg){:loading="lazy"}
{: .img-thumbnail}

### Choosing Chrome version
You can choose which version of Chrome you want to run by using the ```--chrome.binaryPath``` and the full path to the Chrome binary.

Our Docker container only contains one version of Chrome, [let us know](https://github.com/sitespeedio/sitespeed.io/issues/new) if you need help adding more versions.

### Use a newer version of ChromeDriver
ChromeDriver is the driver that handles the communication with Chrome. By default sitespeed.io and Browsertime come with the ChromeDriver version that matches the Chrome version in the Docker container. If you want to run tests on a different ChromeDriver version, you need to download that version of ChromeDriver.

You download ChromeDriver from the [Chrome for Testing](https://googlechromelabs.github.io/chrome-for-testing/) page and then use ```--chrome.chromedriverPath``` to set the path to the new version of the ChromeDriver.

## Safari

You can run Safari on macOS, and on iOS over USB from a Mac. To see more of what you can do with the SafariDriver you can run `man safaridriver` in your terminal.

### Limitations
On macOS Safari we do not support HAR, cookies and request headers. iOS Safari over USB collects HAR + video + visual metrics — see [Run on iOS](#run-on-ios) below.

### iOS Safari over USB (sitespeed.io 40+)
Sitespeed.io 40 (via Browsertime 27) collects HAR, video and visual metrics for Safari on iOS over USB. Two extra dependencies are needed on the Mac that drives the test:

* `ios_webkit_debug_proxy` for HAR (`brew install ios-webkit-debug-proxy`). Browsertime starts and stops `iwdp` automatically and exits with a clear error if it isn't installed.
* `ffmpeg` for visual metrics, plus the bundled CoreMediaIO screen-capture helper that Browsertime ships. The device is woken into screen-capture mode automatically — no manual QuickTime step required.

Then run as usual with `--safari.ios -b safari`. Add `--safari.includeResponseBodies` if you also want response bodies in the HAR.

### Configuration
There are a couple of different specific Safari configurations.

#### Run on iOS
To run on iOS you need to add:

~~~bash
sitespeed.io --safari.ios -b safari
~~~

#### Choose which device
There are a couple of different ways to choose which device to use:

* `--safari.deviceName` set the device name. Device names for connected devices are shown in iTunes.
* `--safari.deviceUDID` set the device UDID. If Xcode is installed, UDIDs for connected devices are available via the output of instruments(1) and in the Devices and Simulators window in Xcode (under "Window > Devices and Simulators").
* `--safari.deviceType` set the device type. If the value of *safari:deviceType* is `iPhone`, SafariDriver will only create a session using an iPhone device or iPhone simulator. If the value of *safari:deviceType* is `iPad`, SafariDriver will only create a session using an iPad device or iPad simulator.
* `--safari.useSimulator` if the value of useSimulator is true, SafariDriver will only use iOS Simulator hosts. If the value of safari:useSimulator is false, SafariDriver will not use iOS Simulator hosts. NOTE: an Xcode installation is required in order to run WebDriver tests on iOS.

#### Use Safari Technology Preview
If you have Safari Technology Preview installed you can use it to run your test. Add `--safari.useTechnologyPreview` to your test.

### Diagnose problems
If you need to file a bug with SafariDriver, you also want to include diagnostics generated by SafariDriver. You do that by adding `--safari.diagnose` to your run.

~~~bash
sitespeed.io --safari.ios -b safari --safari.diagnose https://www.sitespeed.io
~~~

The log file will be stored in **~/Library/Logs/com.apple.WebDriver/**.

## Edge
You can use the Chromium-based version of MS Edge on any OS that supports it. At the moment this is experimental and we cannot guarantee that it works 100%.

~~~bash
sitespeed.io -b edge https://www.sitespeed.io
~~~

Edge uses the exact same setup as Chrome (except the driver), so you use `--chrome.*` to configure Edge :)

## Brave
You can use the [Brave browser](https://brave.com) by setting Brave as the Chrome binary. Download Brave and run it like this on OS X (make sure to adjust the path to your Brave binary):

~~~bash
sitespeed.io --chrome.binaryPath "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" https://www.sitespeed.io
~~~

## Accept or reject the cookie consent
Most sites in Europe show a cookie consent dialog on the first visit. Each run starts a new browser, so without consent you measure the dialog, and the page loads fewer third parties than for a returning visitor that has given consent. Add `--consent accept` or `--consent reject` to test the page that a returning visitor sees (sitespeed.io 44.5.0 and later):

~~~bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} https://www.example.com/ --consent accept
~~~

Before each run, the browser loads the URL and gives the consent. Then it clears the cache but keeps the cookies, goes to a blank page, and tests the URL. So the test has the consent cookies and a cold cache, and the consent page load is not part of the metrics.

Browsertime gives the consent in this order:

1. With the API of OneTrust, Didomi, Cookiebot, Usercentrics or Cookie Information.
2. With the accept or reject button of Complianz, CookieYes, Consentmanager, TrustArc, Quantcast, Google Funding Choices, and the platforms in step 1. It also looks in open shadow roots, and in iframes, for example Sourcepoint.
3. With a button that has a common text, like *Accept all*, *Decline*, *Only necessary*, *Godkänn alla*, *Godta alle*, *Alle akzeptieren*, *Tout refuser* or *Accetta tutto*. It knows the texts in English, Swedish, Norwegian, Danish, Finnish, German, French, Italian, Spanish, Portuguese, Dutch, Polish, Czech and Romanian (Norwegian and the languages after it in sitespeed.io 44.10.0 and later). The whole text of the button must match. This is how it handles CookieTractor, Termly and many WordPress plugins.

It tries for up to 5 seconds, because many dialogs show after the page has loaded. The log tells what it used, for example `Gave cookie consent (accept) with the Cookiebot API`, or `Found no cookie consent`. If it finds no consent, the test runs as usual, and you can [give the consent in a script]({{site.baseurl}}/documentation/sitespeed.io/scripting/cookies-and-consent/).

Use `accept` to measure the page with all the third parties that consent turns on. Use `reject` to measure what a visitor that says no gets.

Some things to know:

* It works in Chrome, Edge and Firefox (Firefox in sitespeed.io 44.6.0 and later). They can clear the cache and keep the cookies. Safari can not.
* It works when you test a URL. In a script, use `commands.consent.accept()` or `commands.consent.reject()`.
* Each run loads the page one extra time, so the test takes longer.
* A dialog that is not a consent dialog, like a language or country chooser, is not closed.
* Some dialogs have no button that rejects in one click, only a button like *Customize or reject* that opens more settings. Then `reject` finds no consent.
* The result tells if the consent was given (sitespeed.io 44.10.0 and later). `info.consent` in the Browsertime JSON has the mode and how the consent was given in each run, for example `{"mode": "accept", "given": ["button with the text \"godta alle\" in an iframe"]}`. An empty string means that it found no consent in that run.

## Test a site under EU law
The coach can not know which law a site is under. Add `--eu` to tell it that the site is under EU law (sitespeed.io 44.12.0 and later):

~~~bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} https://www.example.com/ --eu
~~~

With `--eu` the coach:

* Gives a warning, and a lower privacy score, when the site is served through a US company, for example Cloudflare, Akamai, Fastly or Amazon CloudFront. The company decrypts all traffic to the site, and US law can require it to hand over data. Without `--eu` the advice is information only and does not change the score.
* Checks the trackers that run before the user has made a choice in the consent dialog, when the test does not use `--consent`. A site under EU law must start the trackers only after the user agrees.

How `--eu` works together with `--consent`:

| Options | What the test measures | What the coach checks for trackers |
|---|---|---|
| `--eu` | A first visit, before the user makes a choice | Each tracker is an error |
| `--eu --consent accept` | A visitor that has accepted | Trackers are OK. If the test finds no consent dialog, each tracker is an error |
| `--eu --consent reject` | A visitor that has rejected | Each tracker is an error |
| `--consent accept` or `--consent reject` | As above, for a site under any law | The same as with `--eu` |
| Neither | A first visit | Nothing, because the coach does not know if the site must ask for consent |

Browsertime gives the consent in a browser session before the measured page load, and that session is not part of the result. So with `--consent` the coach can not see the trackers that run before the user clicks. To check them, test the page with `--eu` and without `--consent`.

The coach only finds the trackers that it knows. When it finds none, the site can still track in other ways, for example from the server.

## Choose when to end your test
By default sitespeed.io will use JavaScript to decide when to end the test. The script will run inside the browser and it will stop the test two seconds after the *window.performance.timing.loadEventEnd* has happened. You can also define your own JavaScript that decides when to end the test or use the `--pageCompleteCheckNetworkIdle` switch that stops the tests after 5 seconds of silence on the network.

Here is an example of how you can create your own script. In the example we wait 10 seconds after loadEventEnd happens, but you can also choose to trigger it on a specific event.

~~~bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} https://www.sitespeed.io --browsertime.pageCompleteCheck 'return (function() {try { return (Date.now() - window.performance.timing.loadEventEnd) > 10000;} catch(e) {} return true;})()'
~~~

If loadEventEnd never happens for the page, the test will wait for `--maxLoadTime` until the test stops. By default that time is two minutes (yes that is long).

You can also configure how long your current check will wait until completing with ```--pageCompleteWaitTime```. By default the pageCompleteCheck waits 5000 ms after the onLoad event happens. If you want to increase that to 10 seconds, use ```--pageCompleteWaitTime 10000```. This is also useful if you test with *pageCompleteCheckInactivity* and it takes a long time for the server to respond, you can use *pageCompleteWaitTime* to wait longer than the default.

![Navigation timeline]({{site.baseurl}}/img/navigation-timeline.jpg)
{: .img-thumbnail}

You can also choose to end the test after 5 seconds of inactivity on the network. Do that by adding
```--pageCompleteCheckNetworkIdle``` to your run. The test will then wait for no traffic in the network log for 5 seconds straight and then end.

There's also another alternative: use ```--spa``` to automatically wait for 5 seconds of inactivity in the Resource Timing API (regardless of whether the load event end has fired). If you need to wait longer, use ```--pageCompleteWaitTime```.

If you add your own complete check you can also choose when your check is run. By default we wait until onLoad happens (by using pageLoadStrategy normal). If you want control directly after the navigation, you can get that by adding ```--pageLoadStrategy none``` to your run.

## Custom metrics

You can collect your own metrics in the browser by supplying JavaScript file(s). By default we collect all metrics inside [these folders](https://github.com/sitespeedio/browsertime/tree/main/browserscripts), but you might have something else you want to collect.

Each JavaScript file needs to return a metric/value which will be picked up and returned in the JSON. If you return a number, statistics will automatically be generated for the value (like median/percentiles etc).

For example, say we have a file called scripts.js that counts how many script tags exist on a page. The script would look like this:

~~~javascript
(function() {
  return document.getElementsByTagName("script").length;
})();
~~~

Then to pick up the script, you would run it like this:

~~~bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} https://www.sitespeed.io --browsertime.script scripts.js -b firefox
~~~

You will get a custom script section in the Browsertime tab.
![Custom scripts individual page]({{site.baseurl}}/img/customscripts.png){:loading="lazy"}
{: .img-thumbnail}

And in the summary and detailed summary section.
![Summary page]({{site.baseurl}}/img/summary.png){:loading="lazy"}
{: .img-thumbnail}

Bonus: All custom scripts values will be sent to Graphite, no extra configuration needed!

## Visual Metrics

Visual metrics (Speed Index, Perceptual Speed Index, First and Last Visual Complete, and 85-95-99% Visual Complete) can be collected if you also record a video of the screen. If you use our Docker container you automagically get everything you need. Video and Visual Metrics are turned on by default.

~~~bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} https://www.sitespeed.io/
~~~

On Android you need to follow [these instructions]({{site.baseurl}}/documentation/sitespeed.io/mobile-phones/#video-and-speedindex).


## Using Browsertime
Everything you can do in Browsertime, you can also do in sitespeed.io. Prefixing *browsertime* to a CLI parameter will pass that parameter on to Browsertime.

You can [check what Browsertime can do]({{site.baseurl}}/documentation/browsertime/configuration/).

For example, if you want to pass extra native arguments to Chrome: in standalone Browsertime you do that with <code>--chrome.args</code>. If you want to do that through sitespeed.io you just prefix `browsertime` to the param: <code>--browsertime.chrome.args</code>. Yes we know, pretty sweet! :)

## TCPDump
You can generate a TCP dump with `--tcpdump`.

~~~bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} https://www.sitespeed.io/ --tcpdump
~~~

You can then download the TCP dump for each iteration and the SSL key log file from the result page.

Packets will be written when the buffer is flushed. If you want to force packets to be written to the file when they arrive you can do that with `--tcpdumpPacketBuffered`.

## WebDriver
We use the WebDriver to drive the browser. We use [Chromedriver](https://developer.chrome.com/docs/chromedriver) for Chrome, [Geckodriver](https://github.com/mozilla/geckodriver/releases) for Firefox, [Edgedriver](https://developer.microsoft.com/en-us/microsoft-edge/tools/webdriver/) for Edge and [Safaridriver](https://developer.apple.com/documentation/webkit/testing_with_webdriver_in_safari) for Safari.

Browsertime downloads the latest released driver for Chrome, Edge and Firefox the first time a test needs it. Our Docker images already have the drivers installed. Safari comes bundled with Safaridriver. For Chrome, the ChromeDriver version needs to match the Chrome version. That can be annoying if you want to test on old browsers, upcoming developer versions, or on Android where that version hasn't been released yet.

You can download ChromeDriver yourself from [Chrome for Testing](https://googlechromelabs.github.io/chrome-for-testing/) and use ```--chrome.chromedriverPath``` to help Browsertime find it. You can also choose which version to install with an environment variable when you run the install script: ```CHROMEDRIVER_VERSION=148.0.7355.0 node node_modules/@sitespeed.io/chromedriver/install.js```

You can also choose versions for Edge and Firefox with `EDGEDRIVER_VERSION` and `GECKODRIVER_VERSION`. See [installation](/documentation/sitespeed.io/installation/) for how to install the drivers in advance.

## Navigation and how we run the test

By default a navigation to a new page happens when Selenium (WebDriver) runs a JavaScript that sets `window.location` to the new URL. You can also choose to use WebDriver navigation (*driver.get*) by adding `--browsertime.webdriverPageload true` to your test.

By default the page load strategy is set to "none" meaning sitespeed.io gets control directly after the page started to navigate from WebDriver. You can choose page load strategy with `--browsertime.pageLoadStrategy`.

Then the JavaScript configured by `--browsertime.pageCompleteCheck` is run to determine when the page is finished loading. By default that script waits for the onLoad event to happen. The JavaScript that tries to determine if the page is finished runs after X seconds the first time, configured using `--browsertime.pageCompleteCheckStartWait`. The default is to wait 5 seconds before the first check.

During those seconds the browser needs to navigate (on a slow computer it can take time) and we also want to make sure we do not run that pageCompleteCheck too often because that can interfere with metrics. After the first time the complete check has run, you can choose how often it runs with `--browsertime.pageCompleteCheckPollTimeout`. Default is 1.5 seconds. When the page complete check tells us that the test is finished, we stop the video and start collecting metrics for that page.

## How can I disable HTTP/2 (I only want to test HTTP/1.x)?
In Chrome, you just add the switches <code>--browsertime.chrome.args disable-http2</code>.

For Firefox, you need to turn off HTTP/2 and SPDY, and you do that by setting the Firefox preferences:
<code>--browsertime.firefox.preference network.http.spdy.enabled:false --browsertime.firefox.preference network.http.spdy.enabled.http2:false --browsertime.firefox.preference network.http.spdy.enabled.v3-1:false</code>

## How does it work behind the scene?
We use [Browsertime](https://github.com/sitespeedio/browsertime) to drive the browser. This is the flow per URL you test:

1. We setup connectivity for the browser using different engines depending on [your configuration](/documentation/sitespeed.io/connectivity/).
2. Open the browser with a new user session (cleared cache etc).
3. If you add a request header, a cookie, use Basic Auth, block domains, or clear the cache browser-side, the browser will open the [Browsertime extension](https://github.com/sitespeedio/browsertime-extension) and do what you asked.
4. If you configured a <code>--preScript</code> it runs next.
5. If you configured a <code>--preURL</code> the browser navigates to that URL (you should only do that if you don't use a **preScript**).
6. If you configured <code>--consent</code> the browser loads the URL, gives the cookie consent, clears the cache but keeps the cookies, and goes to a blank page.
7. If you configured the video, the video starts to record the screen.
8. We ask the browser to navigate to the URL (using JavaScript).
9. Check if the URL in the browser has changed to the configured URL (check every 500 ms, time out after 50 s).
10. Loop to 2. until the URL in the browser has changed.
11. Check if the page has finished loading using the preconfigured **pageCompleteCheck** or <code>--pageCompleteCheck</code> or <code>--pageCompleteCheckInactivity</code>.
12. Loop to 4 until the check is done (return true).
13. Stop the video.
14. Collect all the default metrics using JavaScript and your own configured scripts <code>--script</code>.
15. If you configured a <code>--postScript</code> it runs next.
16. The browser is closed.
17. Start over in step 2 for the next run for that URL.
