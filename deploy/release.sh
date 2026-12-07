#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
release="/opt/get-a-job/releases/$(date +%Y%m%d-%H%M%S)"

export NEXT_TELEMETRY_DISABLED=1
npm ci
npm test
rm -rf .next
npm run build
test -f .next/standalone/server.js

cp -R .next/standalone "$release"
cp -R .next/static "$release/.next/static"
if [ -d public ]; then cp -R public "$release/"; fi
rm -f "$release"/.env*
chmod -R a+rX "$release"

ln -sfn "$release" /opt/get-a-job/current
echo "$release"
