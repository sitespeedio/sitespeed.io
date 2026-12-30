---
layout: default
title: Use Docker to run sitespeed.io.
description: With Docker you get a prebuilt container with sitespeed.io, Firefox, Chrome and XVFB. It's super easy to record a video and get visual metrics like Speed Index and First Visual Change.
keywords: docker, configuration, setup, documentation, web performance, sitespeed.io
nav: documentation
category: sitespeed.io
image: https://www.sitespeed.io/img/sitespeed-2.0-twitter.png
twitterdescription: Use Docker to run sitespeed.io.
---

[Documentation]({{site.baseurl}}/documentation/sitespeed.io/) / Docker

# Docker
{:.no_toc}

{:toc}

## Containers

Docker makes it easier to run sitespeed.io because you don't need to install every dependency needed for recording and analysing the browser screen. It's also easy to update your container to a new sitespeed.io version by changing the Docker tag. The drawback of using Docker is that it adds some overhead, and the container is Linux only (the browsers are Linux versions).

We publish containers for AMD and ARM. The AMD containers contain the latest Chrome/Firefox/Edge. The ARM containers are behind and use the latest Chrome/Firefox that was published for ARM.

We have three ready-made containers:
* One slim container that contains only Firefox. You run Firefox headless. Use the container `sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %}-slim`. The container does not have FFmpeg or ImageMagick, so you cannot get any Visual Metrics with this container.
* One with [Chrome, Firefox and Edge](https://hub.docker.com/r/sitespeedio/sitespeed.io/). It also contains FFmpeg and ImageMagick, so we can record a video and get metrics like Speed Index using [VisualMetrics](https://github.com/sitespeedio/browsertime/tree/main/visualmetrics). This is the default container, use it with `sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %}`. If you use the *arm64* version, the container will have Firefox and Chromium installed.
* One container that is based on the default container and includes the [Google Page Speed Insights](https://github.com/sitespeedio/plugin-gpsi) and [Lighthouse plugin](https://github.com/sitespeedio/plugin-lighthouse). Use it with `sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %}-plus1`.


### Structure

The Docker structure in the default container looks like this:

[Node.js + VisualMetrics deps + Firefox/Chrome/Edge/xvfb](https://github.com/sitespeedio/docker-webbrowsers) -> [sitespeed.io](https://github.com/sitespeedio/sitespeed.io/blob/main/Dockerfile)

The base container ([sitespeedio/webbrowsers](https://hub.docker.com/r/sitespeedio/webbrowsers)) bundles Node.js, the dependencies (FFmpeg, ImageMagick and some Python libraries) needed to run [VisualMetrics](https://github.com/sitespeedio/browsertime/tree/main/visualmetrics), specific versions of Firefox, Chrome, and Edge, and xvfb. In the last step, we add sitespeed.io and tag it with the sitespeed.io version number.

The [slim container](https://github.com/sitespeedio/sitespeed.io/blob/main/Dockerfile-slim) is based on the official [Node.js Debian slim image](https://hub.docker.com/_/node).

We lock down the browsers to specific versions for maximum compatibility and stability with sitespeed.io's current feature set; upgrading once we verify browser compatibility.
{: .note .note-info}

## Build
The containers are built in [the release step in GitHub actions](https://github.com/sitespeedio/sitespeed.io/blob/main/.github/workflows/building-docker-release.yml).

If you need to build it yourself, you need to clone the repository and build:

```bash
git clone https://github.com/sitespeedio/sitespeed.io.git
cd sitespeed.io
docker build --load -t sitespeedio/sitespeed.io .
```

## Running using Docker

The simplest way to run using Chrome:

```bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} -b chrome https://www.sitespeed.io/
```

In the real world you should always specify the exact version (tag) of the Docker container to make sure you use the same version for every run. If you use the latest tag you will download newer versions of sitespeed.io as they become available, meaning you can have major changes between test runs (version upgrades, dependency updates, browser versions, etc). So you should always specify a tag after the container name (X.Y.Z). Note that the tag/version number will be the same number as the sitespeed.io release:

```bash
docker run --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} -b chrome https://www.sitespeed.io/
```

If you want to use Firefox (make sure you make the shared memory larger using --shm-size):

```bash
docker run --shm-size 2g --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} -b firefox https://www.sitespeed.io/
```

Using `-v "$(pwd):/sitespeed.io"` will map the current directory inside Docker and output the result directory there.
{: .note .note-info}


## Running on Mac MX ARM
We have an ARM container that uses an almost-latest version of Chromium (using Microsoft's Playwright build) and a newer version of Firefox.

If you plan to run Lighthouse in the +1 container, that will not work. Lighthouse uses its own Chrome installation and at the moment Google does not provide a build that works on ARM Linux.

You can run the AMD containers. If you have a newer version of Docker desktop installed, you can *"Use Rosetta for x86/amd64 emulation"* to run the AMD containers. Go to settings and turn it on (see the screenshot).

![Turn on Rosetta]({{site.baseurl}}/img/rosetta-docker.jpg)
{: .img-thumbnail}

Then run by specifying the platform *--platform linux/amd64*.

```bash
docker run --rm -v "$(pwd):/sitespeed.io" --platform linux/amd64 sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} https://www.sitespeed.io/
```

## More about volumes

If you want to feed sitespeed.io a file of URLs or if you want to store the HTML result, you should set up a volume. Sitespeed.io will do all the work inside the container in a directory located at _/sitespeed.io_. To set up your current working directory, add _-v "$(pwd):/sitespeed.io"_ to your parameter list. Using "$(pwd)" will default to the current directory. To specify a static location, define an absolute path: _-v /Users/sitespeedio/html:/sitespeed.io_

If you run on Windows, it could be that you need to map an absolute path. If you have problems on Windows please check [https://docs.docker.com/docker-for-windows/](https://docs.docker.com/docker-for-windows/).

## Update (download a newer sitespeed.io)

When using Docker upgrading to a newer version is super easy, change X.Y.Z to the version you want to use:

```bash
docker pull sitespeedio/sitespeed.io:X.Y.Z
```

Then change your start script (or where you start your container) to use the new version number.

{% capture sitespeedVersion %}{% include version/sitespeed.io.txt %}{% endcapture %}{% assign sitespeedMajor = sitespeedVersion | split: "." | first %}You can also pin sitespeed.io to a major version and pull the latest patch and minor releases as they ship. For example, to pin to the current major:

```bash
docker pull sitespeedio/sitespeed.io:{{ sitespeedMajor }}
```

Then, as we release new {{ sitespeedMajor }}.x versions, running `docker pull sitespeedio/sitespeed.io:{{ sitespeedMajor }}` will give you the latest released version of {{ sitespeedMajor }}.



## Tags and version

In the real world you should specify the version (tag) of the Docker container to make sure you use the same version for every run. If you use the latest tag you will download newer versions of the container as they become available, meaning you can have major changes between test runs (version upgrades, dependency updates, browser versions, etc). So you should always specify a tag after the container name (X.Y.Z), (X), or (X.Y). This is important for sitespeed.io/Browsertime/Graphite/Grafana containers, and it's important for all containers you use. Never use the *latest* tag!

## Synchronise docker machines time with host

If you want to make sure your containers have the same time as the host, you can do that by adding <code>-v /etc/localtime:/etc/localtime:ro</code> (Note: This is specific to Linux).

Full example:

```bash
docker run --shm-size 2g --rm -v "$(pwd):/sitespeed.io" -v /etc/localtime:/etc/localtime:ro sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} -b firefox https://www.sitespeed.io/
```

## Setting time zone

If you want your container to run in a specific time zone you can do that with TZ.

```bash
docker run -e TZ=America/New_York --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} -n 1 https://www.sitespeed.io
```

## Change connectivity

To change connectivity you should use Docker networks, read all about it [here]({{site.baseurl}}/documentation/sitespeed.io/connectivity/).

## Increase memory

If you test many URLs or many runs at the same time you may get errors like `Allocation failed - JavaScript heap out of memory`. The default memory size for NodeJS is set to 2048 in the Docker container. You can increase that by using the Docker environment variable **MAX_OLD_SPACE_SIZE**.

```bash
docker run -e MAX_OLD_SPACE_SIZE=4096 --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} https://www.sitespeed.io/
```

## Stop a test early

Press Ctrl+C or use `docker stop --time 300 <container>` to stop a test after the run that is going on. You still get the report from the runs that finished. Read more in [Stop a test early]({{site.baseurl}}/documentation/sitespeed.io/configuration/#stop-a-test-early).

## Access localhost

If you run a server locally on your machine and want to access it from sitespeed.io, you can do that easily on Mac and Windows with Docker 18.03 or later by using _host.docker.internal_.

```bash
docker run --shm-size 2g --rm -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} -b firefox http://host.docker.internal:4000/
```

If you are using Linux you should use `--network=host` to make sure localhost is your host machine.

```bash
docker run --shm-size 2g --rm -v "$(pwd):/sitespeed.io" --network=host sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} -b firefox http://localhost:4000/
```

## Access host in your local network

Sometimes the server you want to test is in your local network at work and Docker cannot reach it (but you can from your physical machine). Usually you can fix that by making sure Docker uses the same network as your machine. Add `--network=host` and it should work.

### Docker compose

If you are using docker-compose for setting up Graphite and Grafana, your network name is normally named after the folder that you are running docker-compose from with an additional `_default` in the name, so if your folder name is sitespeedio, your network name would be `sitespeedio_default`.

```bash
docker run --shm-size 2g --rm -v "$(pwd):/sitespeed.io" --network sitespeedio_default sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} -b firefox http://localhost:4000/
```


## Extra start script

You can run your extra start script in the Docker container:

```bash
docker run -e EXTRA_START_SCRIPT=/sitespeed.io/test.sh --rm -v "$(pwd):/sitespeed.io" ...`.
```

## Troubleshooting

If something doesn't work, it's hard to guess what's wrong. Hook up x11vnc with xvfb so that you can see what happens on your screen.

### Inspect the container

We autostart sitespeed.io when you run the container. If you want to check what's in the container, you can do that by changing the entry point.

```bash
docker run -it --entrypoint bash sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %}
```

### Slow first request on a busy disk

Each run starts the browser with a new, empty profile in `/tmp` in the container. When Chrome makes the profile, it writes small databases (cookies, and the certificate database it sets up at the first TLS connection) and waits until the disk has saved them. On a fast disk that takes a few milliseconds. On a spinning disk that other programs write to all the time, for example a server that also runs Graphite, the wait can be seconds.

You see it as a slow first request in some runs: a long TLS time or a long *blocked* time in the waterfall, while the server response time (*wait*) is normal. It changes from run to run, so time to first byte and everything after it get a large spread. On dashboard.sitespeed.io's Graphite server, the first request of a run took between 0.1 and 4 seconds extra.

Keep `/tmp` in memory with `--tmpfs`, so the profile never waits for the disk:

```bash
docker run --rm --shm-size=2g --tmpfs /tmp:rw,size=2g -v "$(pwd):/sitespeed.io" sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} https://www.sitespeed.io/
```

The result is still saved in `/sitespeed.io`, so only the temporary files of the browser move to memory. The size is a maximum, not memory that Docker keeps for the container. On that server, the spread of time to first byte went from 222 ms to 7 ms.

### Visualise your test in XVFB

The docker containers have `x11vnc` installed which enables visualisation of the test running inside `Xvfb`. To view the tests, follow these steps:

- You will need to run the sitespeed.io image by exposing a port for the VNC server. By default this port is 5900. If you plan to change your port for the VNC server, then you need to expose that port.

```bash
docker run --rm -v "$(pwd):/sitespeed.io" -p 5900:5900 sitespeedio/sitespeed.io:{% include version/sitespeed.io.txt %} https://www.sitespeed.io/ -b chrome
```

- Find the container id of the docker container for sitespeed by running:

```bash
docker ps
```

- Now enter into your running docker container for sitespeed.io by executing:

```bash
docker exec -it <container-id> bash
```

- Find the `Xvfb` process using `ps -ef`. It should be using `DISPLAY=:99`.
- Run

```bash
x11vnc -display :99 -storepasswd
```

Enter any password. This will start your VNC server which you can use by any VNC client to view:

- Download VNC client like RealVNC
- Enter VNC server : `0.0.0.0:5900`
- When prompted for password, enter the password you entered while creating the VNC server.
- You should be able to view the contents of `Xvfb`.

## Security
In our build process we [run the Trivy vulnerability scanner](https://github.com/sitespeedio/sitespeed.io/blob/main/.github/workflows/docker-scan.yml) on the Docker image, and we break builds on *CRITICAL* issues. The reason is that if we broke on *HIGH* issues we would probably never be able to release any containers. We update the OS in Docker continuously, but it can happen that we sometimes have HIGH issues.

If you need a container without HIGH security issues, you can build your own containers and manage them yourself.