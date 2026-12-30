---
layout: default
title: Online test
description: "Run sitespeed.io as your own web service: a web GUI and an API that send tests to your own test machines."
keywords: test, documentation, web performance
author: Peter Hedenskog
nav: documentation
image: https://www.sitespeed.io/img/sitespeed-2.0-twitter.png
twitterdescription: "Run sitespeed.io as your own web service: a web GUI and an API that send tests to your own test machines."
---

# Online test
{:.no_toc}

{:toc}

## Introduction
Onlinetest is the simplest way to deploy your own version of sitespeed.io. You add tests in a web GUI, or from the sitespeed.io command line that sends the tests to your server. The tests run on your own test machines, so you can use the same machines for monitoring and for one-off performance tests.

![Add your tests]({{site.baseurl}}/img/onlinestartscreen.png)
{: .img-thumbnail}

While the test runs, you see the URL that it tests, its steps, the time since it started and the first metrics of each run, and a tip from the Coach about how to make a page faster. The log from sitespeed.io is folded away; open it when you need it. When the test is done, you get the sitespeed.io result page.

![A running test]({{site.baseurl}}/img/onlinerunning.png)
{: .img-thumbnail}

You can search all tests, for example by URL, date or browser, and compare two of them. The dates show in the time zone of your browser.

![Search]({{site.baseurl}}/img/onlinesearch.png)
{: .img-thumbnail}

Onlinetest has these parts: the server (the web GUI and the API), one or more testrunners that run the tests, Redis that sends the tests from the server to the testrunners, PostgreSQL that keeps the test history, and a storage for the result pages.

![The setup]({{site.baseurl}}/img/onlinetestsetup.png)
{: .img-thumbnail}

## Try it on online.sitespeed.io

You can try onlinetest on [online.sitespeed.io](https://online.sitespeed.io). It is our own server, and it runs the newest, not yet released version of sitespeed.io (the `main` branch, updated every night). Read [how online.sitespeed.io is set up](/documentation/onlinetest/online-sitespeed-io/) for where the tests run, what each test collects and who can see the results.

The server has limits, because anyone can use it:

* You sign in with a GitHub account that is at least 30 days old before you add a test. Search shows you the tests that you added.
* A test has at most 3 runs.
* Scripting tests and command line options are turned off.
* The API needs an API key.
* Results are kept for 7 days.

You can also run a test against a [WebPageReplay](#test-against-a-recording-webpagereplay) recording of the page on the *Replay* tab.

To test your own web site, set up your own server. The server is paid for by the people and companies that support us on [Open Collective](https://opencollective.com/sitespeedio). A company can also [support a test location](/sponsor/#support-a-test-location), so that there are more locations to test from.

## Try it on your own machine

You need [Docker](https://www.docker.com) and [Docker Compose](https://docs.docker.com/compose/) on Linux or macOS.

```bash
git clone https://github.com/sitespeedio/onlinetest.git
cd onlinetest
./deploy/update.sh --mode local
```

The first time, the script creates `.env` with generated passwords and an API key. It pulls all images, including the sitespeed.io image that runs the tests, and starts Redis, PostgreSQL, SeaweedFS, the server and one testrunner. When it is done, it shows the command that adds a test with your API key.

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) and run your first test.

On Linux, run `sudo modprobe ifb numifbs=1` so that the tests can change the connectivity (3g, 4g, cable, wifi). The `wifi` connectivity needs onlinetest 7.17.0 and sitespeed.io 44.4.0 or later. On macOS, Docker can only use native connectivity, so `update.sh` sets `LOCATION_CONNECTIVITY=native` and the web GUI offers only native.

## Deploy on a server

There are two ways to deploy onlinetest. Both use Docker Compose, `./deploy/update.sh` and a `.env` file. The [production guide](https://github.com/sitespeedio/onlinetest/blob/main/deploy/PRODUCTION.md) has all the details, for example reverse proxy examples for Caddy and nginx, backups and log rotation.

### One server

Everything runs on one machine, and [Caddy](https://caddyserver.com) gets an HTTPS certificate from Let's Encrypt. This is good for a small team that tests a few web sites.

```bash
git clone https://github.com/sitespeedio/onlinetest.git
cd onlinetest
git checkout <release-tag>
./deploy/update.sh --domain yourdomain.com
```

On the first run, the script creates `.env`, generates all passwords and secrets, sets the URLs from your domain and turns off label editing for visitors (`ALLOWLABELEDIT=false`). Make sure that your DNS points the domain to the server. Only port 80 and 443 are open, and Caddy does not publish the Prometheus metrics at `/metrics`.

Then limit which web sites can be tested (see [Limit what users can test](#limit-what-users-can-test)), and run `./deploy/update.sh` again.

### Many servers

The server and its dependencies run on one machine, and each testrunner runs on its own machine. A test then does not share the CPU with the server or with other tests, so the metrics are more stable. Testrunners can also run in other places in the world, or have Android phones connected.

On the server machine:

1. Clone the repository and check out a release tag.
2. Run `./deploy/update.sh --mode server --domain yourdomain.com`. The first time, it creates `.env`, generates the passwords and secrets, sets the URLs from your domain, and starts the server and the dependencies. Before onlinetest 7.12.0, you made `.env` by hand from `.env.example`.
3. Let your reverse proxy send your domain to port 3000 and `/sitespeedio/` to port 9000. The [production guide](https://github.com/sitespeedio/onlinetest/blob/main/deploy/PRODUCTION.md#reverse-proxy-examples) has examples.
4. Block Redis (6379) and SeaweedFS (9000) for everyone except your testrunners. Anyone who can use Redis can add tests that skip the checks in the server. When all testrunners run on the server machine, publish Redis only on that machine with `REDIS_PUBLISH=127.0.0.1:6379`. With a reverse proxy on the same machine, `SERVER_PUBLISH=127.0.0.1:3001` keeps the server off the public network.

On each testrunner machine:

1. Clone the repository and check out the same release tag.
2. On the server machine, run `./deploy/update.sh --mode server --testrunner-env`. Put the lines that it prints in `.env` on the testrunner machine, replace `SERVER_ADDRESS` with the address of the server machine, and choose a `LOCATION_NAME`. That is all that a testrunner needs (onlinetest 7.12.0 and later).
3. Start the testrunner with `./deploy/update.sh --mode testrunner`.
4. On Linux, load the `ifb` kernel module with `sudo modprobe ifb numifbs=1`, and add it to `/etc/modules-load.d/` so that it loads at every boot. `update.sh` warns when it is missing.

A new `LOCATION_NAME` adds a location that users can choose. The same `LOCATION_NAME` on two machines adds capacity to that location: the machines share the queue. Give them the same setup, so a test gives the same result on each of them.

Always run `update.sh` with the `--mode` of that machine. Without `--mode`, the script uses `all-in-one`, and on a testrunner machine it then starts a second server, Redis and PostgreSQL.

### Sign the tests

A test in Redis holds the sitespeed.io configuration, the script and the Docker image to run, and the testrunner runs what it finds there. When the server and the testrunners have the same `QUEUE_SECRET` in `.env`, the server signs each test and the testrunners run only signed tests. Then someone who gets into Redis cannot make your testrunners run their own code.

On one server, `update.sh` makes the secret for you. With many servers, make one with `openssl rand -hex 24` and add it to the `.env` of the server and of every testrunner. Add it to the server first: a testrunner with the secret does not run tests from a server without it.

## Update to a newer version

Read the [changelog](https://github.com/sitespeedio/onlinetest/blob/main/CHANGELOG.md) before you update. It tells you when you need to change something.

### Update onlinetest

Get the new release and run `update.sh` again, with the same mode as before:

```bash
git fetch --tags
git checkout <new-release-tag>
./deploy/update.sh --mode server   # or all-in-one, testrunner or local
```

The script pulls the new images, restarts the containers, shows their status and the log for 10 seconds. It also warns when the new `.env.example` has settings that your `.env` does not have. You can add them to get the new features; without them, the defaults are used.

The server and the testrunner follow the major version of the release, so every update gets the newest image of that major, for example the newest 8.x. To use one exact version, give it with `--version`, for example `./deploy/update.sh --mode server --version 8.0.0`. That writes `SITESPEED_IO_SERVER_VERSION` and `SITESPEED_IO_TESTRUNNER_VERSION` in `.env`; remove them to follow the releases again.

You can update a testrunner while it runs a test (onlinetest 7.15.0 and later). The testrunner stops taking new tests, finishes the running test and then exits. Docker waits up to 65 minutes for it, longer than the default `TEST_TIMEOUT` of 60 minutes. With a longer `TEST_TIMEOUT`, set `TESTRUNNER_STOP_GRACE_PERIOD` (for example `125m`) in `.env`. Press Ctrl+C a second time to stop at once.

With many servers, update the server first and then each testrunner. Run the same major version on the server and on all testrunners.

Some releases change the database, and the changelog then tells you. The new server does not start until the change is in the database, and its log tells you what to run. Apply the change before you run `update.sh`, from the directory of your checkout, for example `COMPOSE_FILE=deploy/docker-compose.production.yml ./server/database/migrations/003-test-owner.sh apply`. The previous server works with the changed database, so you can apply it while the server runs. Read the [README of the migrations](https://github.com/sitespeedio/onlinetest/blob/main/server/database/migrations/README.md) for the other steps (backup, dry-run, verify).

### Update to a new major version

A major version can need changes in `.env` before you update:

1. [Back up PostgreSQL](https://github.com/sitespeedio/onlinetest/blob/main/deploy/PRODUCTION.md#back-up-postgresql).
2. Read the [upgrade notes](https://github.com/sitespeedio/onlinetest/blob/main/deploy/PRODUCTION.md#upgrading-to-a-new-major-version) for each major version between your version and the new one.
3. Change `.env` as the notes tell you.
4. Update with `./deploy/update.sh --mode <mode> --version <major>`, the server first.
5. Look for warnings in the server log, run a test and check that `/admin` asks for a password.

### Update sitespeed.io

From onlinetest 7.12.0, each release sets the versions that it was tested with: the sitespeed.io Docker image that runs the tests, and Redis, PostgreSQL and SeaweedFS. When you update onlinetest, you get them too, and `update.sh` pulls the newest sitespeed.io release of that major version. To keep one exact version, so that a new sitespeed.io release does not change your metrics, pin it in `.env`:

```
SITESPEED_IO_CONTAINER=sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %}
```

Before 7.12.0, `.env` had all versions, so an older install keeps the versions that it was installed with. `update.sh` warns for each version in `.env` that is not the version of the release: remove the line to follow the release. Keep `POSTGRESQL_DOCKER_VERSION` when the warning says that the major version differs, because a new PostgreSQL major version cannot read the old data without a dump and a restore.

You get a new sitespeed.io release only when you run `update.sh`. To get it every day, pull the image from cron, for example `docker pull sitespeedio/sitespeed.io:44`.

## Configuration

### Where you configure

You configure onlinetest in two files in the root of the project. Updates do not change them:

* `.env` has the passwords and keys, and what differs per machine: host names, ports, the domain, the image versions and the location name. The [`.env.example`](https://github.com/sitespeedio/onlinetest/blob/main/.env.example) file documents each setting.
* `server.local.yaml` (onlinetest 7.10.0 and later) has your other server settings, for example the texts on the start page, the limits, the theme and the [settings per location](#settings-per-location-and-supporters). It uses the same format as the [server configuration file](https://github.com/sitespeedio/onlinetest/blob/main/server/config/server.yaml), with comments and without the quoting that HTML needs in `.env`. `update.sh` makes the file the first time it runs.

```yaml
html:
  intro: 'Test pages on example.com. <a href="https://example.com/">Read more</a>.'
maxQueueSize: 30
```

A setting in `.env` wins over `server.local.yaml`, so remove it from `.env` when you move it. Keep `VALID_TEST_DOMAINS` in `.env`: the Docker setup gives it to the server. After a change in either file, run `./deploy/update.sh` with your mode, so that the containers start again with the new values.

The settings in `.env` change the default configuration of the [server](https://github.com/sitespeedio/onlinetest/blob/main/server/config/server.yaml) and of the [testrunner](https://github.com/sitespeedio/onlinetest/blob/main/testrunner/config/testrunner.yaml). Those files list all settings.

From onlinetest 7.6.0, you can set each setting in the server configuration file in `.env`. Write the path of the key in upper case, with `_` between the parts: `html.useLighthouse: true` is `HTML_USELIGHTHOUSE=true`, and `search.resultPerPage: 50` is `SEARCH_RESULTPERPAGE=50`.

You can also start the server or the testrunner with your own copy of the file:

```bash
sitespeed.io-server --config /path/to/server.yaml
sitespeed.io-testrunner --config /path/to/testrunner.yaml
```

The file can be YAML or JSON, and it replaces the default file. You can also change one setting on the command line, for example `--redis.host 192.168.1.10`. The testrunner checks its configuration when it starts. When something is wrong, it does not start, and the log tells you what to fix.

### Enable and disable features

These are the settings that you most likely want to change. The first column is the name in `.env`, the second the name in the server configuration file.

| `.env` | Configuration file | Default | What it does |
|---|---|---|---|
| `VALID_TEST_DOMAINS` | `validTestDomains` | `.*` in `.env.example` | The web sites that users can test in the web GUI: a list of domains (`example.com,mysite.org`) or a regular expression for the host name. |
| `MAXITERATIONS` | `maxIterations` | `21` | The highest number of runs for a test from the web GUI. |
| `MAXQUEUESIZE` | `maxQueueSize` | `0` (no limit) | The highest number of tests that can wait in a queue when a test is added in the web GUI. |
| `DISABLESCRIPTING` | `disableScripting` | `gui` | `gui`: only the API can add scripting tests. `false`: the web GUI can add them too. `true`: no scripting tests. |
| `ALLOWCOMMANDLINE` | `allowCommandLine` | `false` | Turns on the *Command line args* tab, where users can add any sitespeed.io option. |
| `ALLOWLABELEDIT` | `allowLabelEdit` | `true` | Everyone can change the label of a test on the search page. Turn it off on a public server. |
| `HTML_USEWEBPAGEREPLAY` | `html.useWebPageReplay` | `true` | Shows the *Replay* tab, see [Test against a recording](#test-against-a-recording-webpagereplay). |
| `DISABLEGUI` | `disableGUI` | `false` | Turns off the web GUI, so that only the API can add tests. |
| `DISABLESEARCHGUI` | `disableSearchGUI` | `false` | Turns off the search page. Admins can still search on the [admin page](#tests). |
| `API_KEY` | `api.key` | none | The key for the API. Without a key, the API does not accept tests. |
| `API_KEYS_<NAME>` | `api.keys.<name>` | none | A key for each user. |
| `API_PROTECTREADS` | `api.protectReads` | `false` | The HAR and the browsertime result from the API also need the key. |
| `BASICAUTH_LOGIN`, `BASICAUTH_PASSWORD` | `basicAuth` | none | A login for the web GUI. |
| `ADMIN_BASICAUTH_LOGIN`, `ADMIN_BASICAUTH_PASSWORD` | `admin.basicAuth` | `admin` and a generated password | The login for `/admin`. |
| `RETENTION_DAYS` | `retention.days` | `30` | How many days the server keeps tests in PostgreSQL. `0` keeps everything. |
| `RETENTION_REMOVE` | `retention.remove` | `test` | `test` removes the whole test. `data` keeps the test in search and removes the HAR and the browsertime result. |
| `HTML_INTRO` | `html.intro` | none | A text under the logo on the start page. HTML is allowed, for example a link. |
| `HTML_URLPLACEHOLDER` | `html.urlPlaceholder` | an example URL | The placeholder of the URL field on the start page, for example a URL that the server can test. |
| `HTML_OGIMAGE` | `html.ogImage` | none | The image that chat and social media show in a link preview, as an absolute URL. |
| `HTML_DOMAINREQUESTURL` | `html.domainRequestUrl` | none | A page where users can ask you to add a web site that `VALID_TEST_DOMAINS` does not allow. `{domain}` in the URL becomes the domain. |
| `HTML_THEME` | `html.theme` | `console` | The design of the web GUI: `console` or `memphis`. |
| `LOCALIZATION_LOCALE` | `localization.locale` | `en` | The language of the web GUI. |
| `QUEUE_SECRET` | `queue.secret` | generated on one server | Signs the tests, see [Sign the tests](#sign-the-tests). |

These settings are for the testrunner:

| `.env` | Configuration file | Default | What it does |
|---|---|---|---|
| `LOCATION_NAME` | `location.name` | `default` | The name of the location, and of its queue. |
| `LOCATION_HOSTNAME` | `location.hostname` | the host name | The name of the testrunner in the admin page and the metrics, for example `helsinki-1`. In Docker the host name is the container ID, which changes on each update, so `update.sh` sets it to the name of the machine. |
| `LOCATION_CONNECTIVITY` | `location.connectivity` | none | The connectivity profiles for every test type of the testrunner, separated by commas, for example `native`. It replaces the lists in the testrunner configuration file. |
| `LOCATION_API_ONLY` | `location.apiOnly` | `false` | Hides the location in the web GUI, so only the API can use it. |
| `TEST_TIMEOUT` | `test.timeout` | `60` | Stops a test that runs longer than this number of minutes. `0` turns it off. |
| `TESTRUNNER_STOP_GRACE_PERIOD` | – | `65m` | How long Docker waits for the running test when the testrunner stops, for example on an update. Keep it longer than `TEST_TIMEOUT`. |
| `SITESPEED_IO_CONTAINER` | `docker.container` | the newest major | The sitespeed.io Docker image that runs the tests. |
| `DOCKER_EXTRAPARAMETERS` | `docker.extraparameters` | `--cap-add=NET_ADMIN` | Extra parameters for `docker run`, for example a volume or `--shm-size`. |
| `DOCKER_BASELINEDIR` | `docker.baselinedir` | none | The folder on the testrunner machine where tests with `--compare` keep their baseline. |
| `SITESPEEDIO_CONFIG_FILE` | `sitespeedioConfigFile` | none | A sitespeed.io configuration file that every test extends. |
| `SITESPEEDIO_API_CONFIG_FILE` | `sitespeedioApiConfigFile` | none | The file that tests from the API extend instead. |

### Limit what users can test

If other people can open your server, limit what they can do:

* Set `VALID_TEST_DOMAINS` to your own web sites. A list of domains, for example `example.com,mysite.org`, allows each domain and its subdomains (`www.example.com`), but not `notexample.com` or `example.com.evil.net`. For more control, use a regular expression that is matched against the host name, without `https://`, for example `^(www\.|staging\.)example\.com$`. A value with only domains is read as a list, so `example.com` on its own no longer matches other host names that contain it. With a list, the start page shows users which web sites they can test (onlinetest 7.16.0 and later). Only tests from the web GUI are checked: anyone with the API key can test any web site, so keep the key secret.
* To let users ask for more web sites, set `HTML_DOMAINREQUESTURL` to a page where they can ask, for example a GitHub issue form. When a user tries a web site that is not allowed, the error page links to it. `{domain}` in the URL becomes the domain, for example `https://github.com/you/repo/issues/new?template=add-domain.yml&title=Add+{domain}`. It is safer to add the web sites that people ask for than to try to block the bad ones.
* Keep scripting tests out of the web GUI (`DISABLESCRIPTING=gui`, the default). A scripting test runs Node.js code on the testrunner.
* Keep the *Command line args* tab off (`ALLOWCOMMANDLINE=false`, the default). The options can make the testrunner open URLs that do not match `VALID_TEST_DOMAINS`. Even when it is on, the testrunner removes options that can run code or change the browser, for example `--preScript` and `--chrome.args`.
* Set `MAXITERATIONS` and `MAXQUEUESIZE`, so that one user cannot use your testrunners for a long time.
* Add a login with `BASICAUTH_LOGIN` and `BASICAUTH_PASSWORD`. It applies to all pages except `/api/` and `/admin/`.
* Ask users to sign in with GitHub or another provider before they add tests, see [Ask users to sign in](#ask-users-to-sign-in).

### Ask users to sign in

On a public server anyone can add tests. You can ask users to sign in first, with GitHub or with any OpenID Connect provider (Google, Microsoft, Okta, Keycloak and others). [oauth2-proxy](https://oauth2-proxy.github.io/oauth2-proxy/) does the login, and the reverse proxy asks it when a user adds, re-runs or changes a test. Users who did not sign in can still open the start page and fill in the form. When they click *Analyze*, they get a sign-in page, and the test starts when they have signed in (onlinetest 8.1.0 and later). Results, search and the API stay open, so links to results still work. A signed-in user sees the user name and a *Sign out* link at the top of each page.

To use GitHub, [create an OAuth app](https://github.com/settings/developers) with the callback URL `https://<your domain>/oauth2/callback` and add to `.env`:

```
COMPOSE_PROFILES=login
OAUTH2_PROXY_CLIENT_ID=<client ID of the app>
OAUTH2_PROXY_CLIENT_SECRET=<client secret of the app>
OAUTH2_PROXY_COOKIE_SECRET=<output of: openssl rand -hex 16>
```

Then run `update.sh` again. To let only the members of a GitHub organization in, set `OAUTH2_PROXY_GITHUB_ORG`. For an OpenID Connect provider, set `OAUTH2_PROXY_PROVIDER=oidc` and `OAUTH2_PROXY_OIDC_ISSUER_URL`, and use `OAUTH2_PROXY_EMAIL_DOMAINS` to let only the users of your company in.

With the login on, you can also set:

* `MAXTESTSPERUSERPERHOUR`: how many tests one user can add in one hour.
* `MINGITHUBACCOUNTAGEDAYS`: how old, in days, the GitHub account of a user must be to add tests, for example `30`. A new GitHub account is free, so a user that you block could make a new one. The server asks GitHub when the account was made and keeps the answer for a day. When GitHub does not answer, the test is refused and the user can try again later. It works only with the GitHub login: with another provider, all tests are refused.
* `SEARCH_ONLYOWNTESTS=true`: search shows users only the tests that they added, and all tests from the API, for example your monitoring tests. Users who did not sign in see only the tests from the API. Admin shows all tests, and a result page stays open for everyone who has its link. Tests from the web GUI that were added before you turned on the login have no user, so only admin shows them. The server saves the user name with each test, and removes it with the test after `RETENTION_DAYS`.

The single-server setup (`./deploy/update.sh --domain example.com`) does all of this with its Caddy. With `--mode server`, `COMPOSE_PROFILES=login` starts oauth2-proxy on `127.0.0.1:4180`, and your own reverse proxy must ask it. The [production guide](https://github.com/sitespeedio/onlinetest/blob/main/deploy/PRODUCTION.md#ask-users-to-sign-in) has an example for nginx. The server trusts the headers from oauth2-proxy (`X-Auth-Request-User`, `X-Auth-Request-Email` and `X-Auth-Request-Access-Token`), so your proxy must remove them when a client sends them. Otherwise anyone can say that they are another user.

### Settings per location and supporters

A location can have its own settings in `locations` in `server.local.yaml`:

```yaml
locations:
  Frankfurt:
    validTestDomains: ".*"
    maxQueueSize: 20
    supporter:
      name: Acme
      url: https://acme.example.com/
      logo: /extras/acme.svg
      text: 'Acme pays for this server, so you can test <a href="https://acme.example.com/">any site</a> here.'
```

* `validTestDomains`: the web sites that the web GUI can test in this location.
* `maxQueueSize`: how many tests can wait in its queue.
* `supporter`: a name, a link, a logo and a text. The start page shows them when a user chooses the location, and so does the page of a running test. HTML is allowed in the text.

Use it for example when a company pays for a server: its location can test more web sites, and users see who pays for it. A location without settings uses the settings of the server. The name is the `LOCATION_NAME` of the testrunner, with the same upper and lower case. Serve the logo from your own server, for example from `html.extras`, so that the browsers of your users do not ask the supporter for it.

In `.env`, write the path of each key, for example `LOCATIONS_FRANKFURT_MAXQUEUESIZE=20`. Set one location either in `server.local.yaml` or in `.env`.

### Give users access to the API

The API accepts tests only when the server has a key. Set `API_KEY` in `.env`, or give each user a key:

```
API_KEYS_ALICE=ALICES_SECRET_KEY
API_KEYS_BOB=BOBS_SECRET_KEY
```

Then you can stop one user without changing the key for everyone. The name cannot have an underscore. The server logs which key added each test.

### Configure sitespeed.io

A test gets its sitespeed.io configuration from several places. When two places set the same option, the later one wins:

1. The sitespeed.io configuration file on the testrunner (`SITESPEEDIO_CONFIG_FILE`, or `SITESPEEDIO_API_CONFIG_FILE` for tests from the API).
2. The `sitespeed.io` block in the testrunner configuration file. The S3 upload settings from `.env` are here.
3. The `sitespeed.io` block (or `defaultSitespeedioConfigFile`) in the server configuration file.
4. What the user chose for the test in the web GUI or sent with the API.

Put settings that belong to a machine, for example where it uploads the result, in the file on the testrunner. The secrets in that file stay on the testrunner and are not sent through Redis. The path is inside the sitespeed.io container, so mount the folder with `DOCKER_EXTRAPARAMETERS`:

```
SITESPEEDIO_CONFIG_FILE=/config/gui.json
SITESPEEDIO_API_CONFIG_FILE=/config/api.json
DOCKER_EXTRAPARAMETERS=--cap-add=NET_ADMIN --shm-size=2g -v /path/on/the/machine:/config:ro
```

With `SITESPEEDIO_API_CONFIG_FILE` you can, for example, send the metrics of your own scheduled tests to Graphite, and keep the tests from the web GUI out of Graphite. A re-run from the web GUI is a web GUI test, also when the first test came from the API.

### Style the web GUI

* `HTML_THEME` chooses between the two designs: `console` and `memphis`. The console design has a light and a dark mode that follow the settings of the user.
* `HTML_INTRO` adds a text under the logo on the start page, for example what the server is for. Only the person who sets up the server writes the text, so HTML is allowed. When `VALID_TEST_DOMAINS` is a list of domains, the start page lists them under the text, so you do not need to write them there.
* `HTML_URLPLACEHOLDER` changes the example in the URL field, and `HTML_OGIMAGE` sets the image of a link preview in chat and social media.
* `HTML_DOMAINREQUESTURL` links the error page for a web site that is not allowed to a page where users can ask you to add it.
* `html.logo`, `html.logoHeader` and the favicons in the server configuration file change the images.
* `html.css.override` adds your own CSS file. Put the file in a folder, set the folder in `html.extras.path`, and the server serves it under `/extras/`.
* `html.showRandomAIImage: true` shows a random AI-generated image instead of the log while the test runs.

### Change the language

The web GUI is available in Arabic (`ar`), Bengali (`bn`), Chinese (`zh-CN`), English (`en`), French (`fr`), German (`de`), Hindi (`hi`), Portuguese (`pt`), Russian (`ru`), Spanish (`es`) and Urdu (`ur`). Set the language with `LOCALIZATION_LOCALE`. To add your own language, copy the [English file](https://github.com/sitespeedio/onlinetest/blob/main/server/locales/en.json) and set the folder with your files in `localization.directory` in the server configuration file.

### HTTPS

On one server, Caddy gives you HTTPS. With many servers, put a reverse proxy in front of the server machine; the [production guide](https://github.com/sitespeedio/onlinetest/blob/main/deploy/PRODUCTION.md#reverse-proxy-examples) has examples for Caddy and nginx. The server can also use a certificate itself:

```yaml
server:
  ssl:
    key: /path/to/key.pem
    cert: /path/to/cert.pem
```

## The testrunner

### Test types

The testrunner configuration file lists the tests that a location can run. The default looks like this:

```yaml
location:
  name: "default"
  setup:
    - name: "Desktop Browsers"
      type: "desktop"
      browsers: ["chrome", "firefox", "edge"]
      connectivity: ["native", "3g", "4g", "cable", "wifi"]
      useDocker: false
    - name: "Emulated Mobile"
      type: "emulatedMobile"
      browsers: ["chrome"]
      connectivity: ["native", "3g", "4g", "cable", "wifi"]
      useDocker: false
```

The browsers and the connectivity are the choices that users get in the web GUI. With `useDocker: true` the tests run in the sitespeed.io Docker image, which has all three browsers; the testrunner Docker image uses it by default. Without Docker, the testrunner runs the sitespeed.io that is installed on the machine, so you install the browsers yourself.

### Android

To run tests on Android phones, set up the phone and the machine as in the [sitespeed.io instructions](/documentation/sitespeed.io/mobile-phones/#test-on-android). The testrunner machine needs ADB and the sitespeed.io dependencies (for example to analyse the video). Add each phone with its device ID:

```yaml
- name: "Android"
  type: "android"
  browsers: ["chrome", "firefox"]
  model: "Moto G5"
  deviceId: "ZY322MMFZ2"
  useDocker: false
  connectivity: ["native"]
```

Each phone gets its own queue, so a user chooses a phone. To let several phones of the same model share the work, give them the same `queue`:

```yaml
- name: "Android"
  type: "android"
  browsers: ["chrome", "firefox"]
  model: "Moto G5"
  deviceId: "ZY322MMFZ2"
  useDocker: false
  connectivity: ["native"]
  queue: "motog5"

- name: "Android"
  type: "android"
  browsers: ["chrome", "firefox"]
  model: "Moto G5"
  deviceId: "HAY562MARW6"
  useDocker: false
  connectivity: ["native"]
  queue: "motog5"
```

The `deviceId` of each phone must be unique.

### Test against a recording (WebPageReplay)

A test against a live web site also measures the network and the servers of the site, so the metrics change from run to run. With [WebPageReplay]({{site.baseurl}}/documentation/sitespeed.io/webpagereplay/), the testrunner first records the page and then runs every iteration against the recording on the testrunner machine. The runs usually differ less from each other, and a change to the page itself is easier to see.

On the *Replay* tab, users turn on the replay (onlinetest 7.11.0 and later). The replay uses the connectivity from the *Settings* tab (native, wifi, cable, 4g or 3g) for the latency, and on Linux the download speed, between the browser and the recording. Native adds no latency. Only testrunners that run tests in Docker, and Android phones, can replay; for other testrunners the tab says so. Search shows a *replay* tag on these tests, and `replay:` in search finds them (`replay:3g` finds the replays with 3g). Set `HTML_USEWEBPAGEREPLAY=false` to hide the tab.

From the API, add `--webpagereplay` to your sitespeed.io command. On a testrunner with Docker, the replay uses the connectivity of the test in the same way: `-c 3g`, or `-c custom --latency 120` (and `--downstreamKbps 2000` for the download speed on Linux) for your own values. Without a connectivity, the replay adds 100 ms latency.

```bash
sitespeed.io --api.hostname my.server.com --api.key MY_KEY --api.location default --webpagereplay -c custom --latency 120 https://www.sitespeed.io
```

### Android with WebPageReplay
You can run tests on your Android phones against WebPageReplay. The testrunner first records the page with WebPageReplay on the testrunner machine and then runs the test against the recording. The phone reaches WebPageReplay through `adb reverse`, so you do not need to change the network on the phone.

The testrunner machine needs:
* sitespeed.io installed globally (`npm install sitespeed.io -g`), so that both `sitespeed.io` and `sitespeed.io-wpr` are in the path.
* The `wpr` binary in the path. On Linux, copy it from the sitespeed.io repository: [docker/webpagereplay/linux/](https://github.com/sitespeedio/sitespeed.io/tree/main/docker/webpagereplay/linux) has one for amd64 and one for arm64. On a Mac, build it with [webpagereplay-builder](https://github.com/soulgalore/webpagereplay-builder), which also builds the macOS arm64 binary. The testrunner injects its own `testrunner/wpr/deterministic.js`, which comes from the same WebPageReplay version as the binaries in the sitespeed.io repository, so update `wpr` when you update the testrunner.
* ADB, like for all Android tests.

Chrome must trust the certificate that WebPageReplay uses. Add the Chrome arguments to the sitespeed.io configuration file of the testrunner (`sitespeedioConfigFile`). You cannot add them from the web GUI, because the testrunner removes `--browsertime.chrome.args` from the command line options in the GUI.

```json
{
  "browsertime": {
    "chrome": {
      "args": [
        "ignore-certificate-errors-spki-list=PhrPvGIaAMmd29hj8BCZOq096yj7uMpRNHpn5PDxI6I=",
        "user-data-dir=/data/tmp/chrome"
      ]
    }
  }
}
```

To run a test against WebPageReplay from the web GUI, choose the Android test type and the phone, and add `--webpagereplay` in the command line tab. The command line tab is off by default: turn it on with `ALLOWCOMMANDLINE=true` in `.env`.

To run a test from the API, add `--webpagereplay` to your sitespeed.io command:

```bash
sitespeed.io --api.hostname my.server.com --api.key MY_KEY --api.location default --api.testType android --android --browsertime.chrome.android.deviceSerial ZY322MMFZ2 --webpagereplay https://www.sitespeed.io
```

Some things to know:
* WebPageReplay uses the ports 8085 and 8086 and one recording file on the testrunner machine. Run only one WebPageReplay test at the same time on one machine. If you have many phones on one machine, do not let them run WebPageReplay tests in parallel.
* WebPageReplay sends the traffic through `adb reverse`. Do not turn on gnirehtet for the phone when you run WebPageReplay tests.
* The testrunner does not add latency when it replays on Android. Use the same network setup for the tests that you want to compare.
* Look at the HAR files of the first tests to verify that WebPageReplay replays your page correctly.

### A location only for API tests

Set `LOCATION_API_ONLY=true` in the `.env` of a testrunner to keep it for your own tests, for example monitoring tests that send metrics to Graphite. The web GUI does not show the location, and tests from the API use it with `--api.location <its LOCATION_NAME>`. The tests from the web GUI then do not wait for your monitoring tests or change their measurements.

### Cookie banner

Most sites in Europe show a cookie banner on the first visit, so a test measures the banner, and a page with fewer third parties than most returning visitors get. The *Cookie banner* choice on the start page (onlinetest 8.1.0 and later) sets what the test does with it. *Leave it* tests the first visit. With *Accept it* or *Reject it*, the browser gives the consent before the test, so you test the page that a returning visitor sees. See [Accept or reject the cookie consent](/documentation/sitespeed.io/browsers/#accept-or-reject-the-cookie-consent) for how it works. It works in Chrome, Edge and Firefox, and the testrunner needs sitespeed.io 44.5.0 or later.

### Lighthouse

To let users run Lighthouse, set `HTML_USELIGHTHOUSE=true` in `.env` (onlinetest 7.6.0 and later) or `html.useLighthouse: true` in the server configuration file. The *Extras* tab then has a Lighthouse choice. The testrunner needs the Lighthouse plugin: use the `sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %}-plus1` image, or install `@sitespeed.io/plugin-lighthouse` globally when you run without Docker.

## The dependencies

### Redis

Redis sends the tests from the server to the testrunners and the results back. The default setup uses [Redis](https://redis.io) and has also been tested with [Valkey](https://github.com/valkey-io/valkey). The password comes from `REDIS_PASSWORD` in `.env`. Change `maxmemory` in [redis-conf/redis.conf](https://github.com/sitespeedio/onlinetest/blob/main/redis-conf/redis.conf) to fit your server. `queue.removeOnComplete` and `queue.removeOnFail` in the server configuration set how many finished tests Redis keeps.

### PostgreSQL

PostgreSQL keeps the test history: every test, its configuration and script, and its HAR and browsertime result. Docker Compose creates the database. To set it up by hand, use the [setup script](https://github.com/sitespeedio/onlinetest/tree/main/server/database/setup). Once a day the server removes tests older than `RETENTION_DAYS`. Only the server uses PostgreSQL, so its port is not published.

### Result storage

The testrunners upload the result pages to [SeaweedFS](https://github.com/seaweedfs/seaweedfs), an S3-compatible storage that keeps them for 30 days. `RESULT_BASE_URL` is the URL where users open the results.

You can use any storage that sitespeed.io can upload to: S3, Google Cloud Storage or your own server with scp. Set `SITESPEED_IO_S3_ENDPOINT=` (empty) in `.env` and add the upload settings to the sitespeed.io configuration file on the testrunner. Set it empty in the `.env` of the server machine too, so that SeaweedFS does not run there.

Serve the result pages with the header `Content-Security-Policy: sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads`. A scripting test can put its own HTML and JavaScript in the result, and the sandbox stops it from acting on your onlinetest site.

## The admin page

`/admin/` has its own login: `ADMIN_BASICAUTH_LOGIN` and `ADMIN_BASICAUTH_PASSWORD` in `.env`. Without them, everyone who can open the server can use the admin page. From onlinetest 7.18.0, the admin page has four tabs: *Overview*, *Tests*, *Usage* and *Settings*.

![The admin page]({{site.baseurl}}/img/onlineadmin.png)
{: .img-thumbnail}

### Overview

The overview shows the activity of the last 24 hours, the tests that run now, the latest failed tests and the size of each queue. You can empty a queue there. The page updates itself every 15 seconds.

For each connected testrunner, you see its location and setup, the version of the testrunner and its sitespeed.io image, when its location last completed a test, and when the testrunner last sent its heartbeat. A testrunner version that is not the same as the version of the server shows in orange. When tests failed because they had no valid signature, the testrunner shows how many in the last 24 hours. Then the server and the testrunner do not have the same `QUEUE_SECRET`.

### Tests

The *Tests* tab has the same search as the [search page](#introduction), also when you turned off the search page with `DISABLESEARCHGUI`. For each test you can:

* **Cancel** a test that waits or runs. A test that waits is removed from the queue. The testrunner stops a test that runs, if the testrunner has onlinetest 7.18.0 or later. An older testrunner runs the test to the end. A cancelled test gets the status failed, with the reason *Cancelled by an admin*.
* **Delete** a test. The test is removed from the database. The result pages stay in the result storage until the retention removes them. You cannot delete a test that runs: cancel it first.
* **Run again** a test from the web GUI. You cannot run a test from the API again here.

### Usage

The *Usage* tab shows the URLs and scripts with the most tests in each location, for the last 24 hours and the last 7 days: the number of tests, how many failed and when the last test was added. Each URL links to its tests on the *Tests* tab, so you can see who tests a site often and cancel or delete the tests.

### Settings

The *Settings* tab shows each setting in the server configuration file, its value, its name in `.env` and where the value comes from: the default, `server.local.yaml` or `.env`. It does not show secrets: for passwords, keys and `QUEUE_SECRET` it shows only if they are set, and it does not show the sitespeed.io configuration. Use the tab to see which value the server uses when you set a setting in more than one place.

The tab also warns when you set a location both in `.env` and in `server.local.yaml`. The server uses only one of them, so set each location in one place.

## Monitor the server

The server has [Prometheus](https://prometheus.io) metrics at `/metrics` (onlinetest 7.8.0 and later):

* the connected testrunners per location, and the waiting and running tests
* the added, completed and failed tests, how long tests wait in the queue and how long they run
* the CPU, memory, disk and CPU steal of each testrunner machine, which the testrunners send with their heartbeat, so you need no agent on those machines
* the versions of the server, the testrunners and their sitespeed.io image
* the HTTP and database response times, and the memory and CPU of the server

Let Prometheus read them, for example in the Docker network of the server:

```yaml
scrape_configs:
  - job_name: onlinetest
    static_configs:
      - targets: ['sitespeed.io-server:3000']
```

[grafana/onlinetest.json](https://github.com/sitespeedio/onlinetest/blob/main/grafana/onlinetest.json) is a Grafana dashboard for the metrics. Import it and choose your Prometheus data source. The dashboard draws a line on every graph when the server restarts and when a testrunner gets a new sitespeed.io image, so you can see if a change in the numbers came with a new version. Set `LOCATION_HOSTNAME` on each testrunner, so that its numbers keep their name after an update.

Alert at least when `test_runners_connected` is 0 for a location (no testrunner can run its tests) and when `tests_failed_total` grows fast (for example a broken sitespeed.io image).

The metrics of the server cannot show if visitors reach it: the proxy, DNS and the HTTPS certificate are outside the server. Let the [Prometheus blackbox exporter](https://github.com/prometheus/blackbox_exporter) load your site in a job whose name starts with `blackbox`, and the *From the outside* section of the dashboard shows if the site answers, how fast, and when the certificate expires.

Everyone who can open the server can read `/metrics`. On a public server, block `/metrics` in your proxy.

## Using the API

You add tests from the sitespeed.io command line. sitespeed.io then sends the test to your server instead of running it, and the testrunner runs it with the same options:

```bash
sitespeed.io https://www.sitespeed.io --api.hostname YOUR_HOST --api.location default --api.key YOUR_KEY
```

You need these options:

* `--api.hostname` - the host name of your server, without `https://`.
* `--api.location` - the `LOCATION_NAME` of the testrunner.
* `--api.key` - the API key.

You can also use:

* `--api.port` - the port of the server. The default is 3000. If the server uses HTTPS, use `--api.port 443`.
* `--api.testType` - `desktop`, `emulatedMobile` or `android`. Without it, the type comes from `--mobile` and `--android`.
* `--api.action` - `add` adds the test, `addAndGetResult` (the default) adds the test and waits for the result, and `get` gets the result of the test in `--api.id`.
* `--api.label` - a label for the test, which you see in search.
* `--api.priority` - the priority of the test. 1 is the highest, the default is 10.
* `--api.json` - print the result as JSON.
* `--api.silent` - log nothing from the API.

All other sitespeed.io options, like `-b firefox` or `-n 5`, go to the testrunner. Only the options that you type are sent, so the testrunner's own configuration is used for everything else. Tests from the API are not checked against `VALID_TEST_DOMAINS` or `MAXITERATIONS`.

The server also has a REST API:

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/` | The version of the server. |
| GET | `/api/testRunners` | The testrunners and their setup. |
| GET | `/api/status/:testId` | The status of a test: `waiting`, `active`, `completed` or `failed`. |
| GET | `/api/har/:testId` | The HAR file of a test. |
| GET | `/api/result/:testId` | The browsertime result of a test. |
| POST | `/api/add` | Add a test. The sitespeed.io command line uses it. |

With `API_PROTECTREADS=true`, the HAR and the result need the key too, in the `X-API-Key` header or the `api.key` query parameter.

## Run without Docker

You can run the server and the testrunner with [Node.js](https://nodejs.org/) 24 or later, and the dependencies in Docker. This is useful when you develop onlinetest, or when the testrunner runs on a machine with phones.

```bash
npm install @sitespeed.io/server -g
npm install @sitespeed.io/testrunner -g
```

Start them with `sitespeed.io-server` and `sitespeed.io-testrunner`, with `--config` for your own configuration file. Without Docker, the testrunner uses the `sitespeed.io` that is installed on the machine; follow the [sitespeed.io installation]({{site.baseurl}}/documentation/sitespeed.io/installation/#using-node-js).

To work on onlinetest itself, use the repository:

```bash
cp .env.example.local .env
docker compose -f docker-compose.dependencies.yml -f standalone/docker-compose.dependencies.standalone.yml up -d
npm install --prefix server && npm start --prefix server
npm install --prefix testrunner && npm start --prefix testrunner
```

## Checklist for production

1. Use the passwords and secrets that `update.sh` generated, or change every `CHANGE_ME` value in `.env`.
2. Set `QUEUE_SECRET` on the server and on all testrunners.
3. Block Redis and SeaweedFS for everyone except your testrunners.
4. Set `VALID_TEST_DOMAINS` to the web sites that users may test.
5. Keep scripting tests and the command line tab out of the web GUI, unless you trust everyone who can open it.
6. Set `MAXITERATIONS` and `MAXQUEUESIZE`.
7. Choose how long you keep the tests with `RETENTION_DAYS`.
8. Back up PostgreSQL.
9. Block `/metrics` in your proxy (Caddy on one server does it for you), and let Prometheus or another monitoring tell you when no testrunner is connected.
10. On a public server, turn off `ALLOWLABELEDIT`.
11. On a public server, think about [asking users to sign in](#ask-users-to-sign-in).
