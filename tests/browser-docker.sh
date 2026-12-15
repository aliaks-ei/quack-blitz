#!/bin/sh
set -eu
mkdir -p .context
docker run --rm -e TARGETS="${TARGETS:-}" --init --network none --shm-size=512m \
 -v "$PWD/node_modules/playwright-core:/check/node_modules/playwright-core:ro" \
 -v "$PWD/index.html:/check/index.html:ro" -v "$PWD/dist:/check/dist:ro" -v "$PWD/tests:/check/tests:ro" \
 -v "$PWD/.context:/check/.context" -w /check \
 mcr.microsoft.com/playwright:v1.56.1-noble node tests/browser.mjs
