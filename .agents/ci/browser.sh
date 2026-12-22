# Playwright's Chromium for react-form's browser tests, without root: a check can't use sudo or install
# system packages, so the libraries Chromium needs are unpacked into $HOME/browser-libs, and its fonts into $HOME/.fonts.
set -eu
d=$HOME/browser-libs
mkdir -p "$d/lists/partial" "$d/cache/archives/partial"
apt="apt-get -qq -o Debug::NoLocking=1 -o Dir::State::Lists=$d/lists -o Dir::Cache=$d/cache"
$apt update
$apt install --yes --no-install-recommends --download-only libasound2t64 libatk-bridge2.0-0t64 libatk1.0-0t64 \
  libatspi2.0-0t64 libcairo2 libcups2t64 libdbus-1-3 libdrm2 libgbm1 libglib2.0-0t64 libnspr4 libnss3 \
  libpango-1.0-0 libx11-6 libxcb1 libxcomposite1 libxdamage1 libxext6 libxfixes3 libxkbcommon0 libxrandr2 \
  fontconfig-config fonts-liberation
for deb in "$d"/cache/archives/*.deb; do dpkg-deb -x "$deb" "$d"; done
mkdir -p "$HOME/.fonts" && cp -r "$d/usr/share/fonts/." "$HOME/.fonts"
pnpm dlx playwright@1.64.1 install chromium-headless-shell
