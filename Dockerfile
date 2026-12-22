FROM sitespeedio/webbrowsers:chrome-159.0-firefox-162.0-edge-159.0-20261218

ARG TARGETPLATFORM

ENV SITESPEED_IO_BROWSERTIME__XVFB=true
ENV SITESPEED_IO_BROWSERTIME__DOCKER=true
ENV PYTHON=python3

COPY docker/webpagereplay/$TARGETPLATFORM/wpr /usr/local/bin/
COPY docker/webpagereplay/wpr_cert.pem /webpagereplay/certs/
COPY docker/webpagereplay/wpr_key.pem /webpagereplay/certs/
COPY docker/webpagereplay/deterministic.js /webpagereplay/scripts/deterministic.js
COPY docker/webpagereplay/LICENSE /webpagereplay/

RUN sudo apt-get update && \
    sudo apt-get install -y --no-install-recommends \
        libnss3-tools \
        net-tools \
        iproute2 && \
    sudo rm -rf /var/lib/apt/lists/* && \
    mkdir -p $HOME/.pki/nssdb && \
    certutil -d $HOME/.pki/nssdb -N

ENV PATH="/usr/local/bin:${PATH}"

RUN wpr installroot --https_cert_file /webpagereplay/certs/wpr_cert.pem --https_key_file /webpagereplay/certs/wpr_key.pem

RUN mkdir -p /usr/src/app
WORKDIR /usr/src/app

COPY package.json /usr/src/app/
COPY package-lock.json /usr/src/app/
COPY tools/postinstall.js /usr/src/app/tools/postinstall.js
# The driver packages have no install script. Install the drivers now, so that a test does not download them.
# On ARM64, Chromedriver is in the base image and Edge is not available.
RUN npm ci --omit=dev --ignore-scripts && \
    node node_modules/@sitespeed.io/geckodriver/install.js && \
    if [ "$(uname -m)" = "x86_64" ]; then \
      node node_modules/@sitespeed.io/chromedriver/install.js && \
      node node_modules/@sitespeed.io/edgedriver/install.js; \
    fi && \
    npm cache clean --force && \
    rm -fR /usr/src/app/node_modules/selenium-webdriver/bin

COPY ./bin/ /usr/src/app/bin/
COPY ./lib/ /usr/src/app/lib/

COPY docker/scripts/start.sh /start.sh

## This is to avoid click the OK button
RUN mkdir -m 0750 /root/.android
ADD docker/adb/insecure_shared_adbkey /root/.android/adbkey
ADD docker/adb/insecure_shared_adbkey.pub /root/.android/adbkey.pub

# Allow all users to run commands needed by sitespeedio/throttle via sudo
# See https://github.com/sitespeedio/throttle/blob/main/lib/tc.js
# Allow only the subcommands that throttle uses. With all of tc or ip, a user
# can read all files as root ("ip -batch FILE") or start a root shell
# ("ip netns exec").
RUN echo 'ALL ALL=NOPASSWD: /usr/sbin/tc qdisc *, /usr/sbin/tc filter *, /usr/sbin/ip link *, /usr/sbin/ip route, /usr/sbin/route' > /etc/sudoers.d/tc

ENTRYPOINT ["/start.sh"]
VOLUME /sitespeed.io
VOLUME /baseline

WORKDIR /sitespeed.io
