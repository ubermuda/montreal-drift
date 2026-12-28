#!/bin/sh
# Builds the website in dist/. The city is the front page; /city.html would clash with the /city/ data folder.
set -eu
cd "$(dirname "$0")/.."
npm run build
sed 's|<title>.*</title>|<title>Montreal Drift</title>|' dist/city.html > dist/index.html
rm dist/city.html
# Without this page, Cloudflare Pages answers a missing file with the front page and says all is well.
echo '<!doctype html><title>Not found</title><p>Not found. <a href="/">Montreal Drift</a></p>' > dist/404.html
