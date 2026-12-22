# What `test` runs in: Node.js as in .node-version, and the Chrome that Vitest's browser tests use on CI.
FROM node:24.8.0-trixie-slim@sha256:a7f91166324d17fa1029718c876f3b02fb542e64d3cf40208ae6d31ff33c90c9
RUN apt-get update \
  && apt-get install --yes --no-install-recommends bash ca-certificates curl git python3 \
  && curl -fsSLo /tmp/chrome.deb https://dl.google.com/linux/chrome/deb/pool/main/g/google-chrome-stable/google-chrome-stable_159.0.8154.112-1_amd64.deb \
  && echo '41145cd1d7b45a1e6138cb5dd57af3ceadd500693c011638c9befc8be8cede84  /tmp/chrome.deb' | sha256sum -c \
  && apt-get install --yes --no-install-recommends /tmp/chrome.deb \
  && rm -rf /tmp/chrome.deb /var/lib/apt/lists/*
