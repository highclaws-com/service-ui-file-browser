#!/usr/bin/env bash
# Builds a single-file Remotion Player page (build/preview.html) for remote review.
set -euo pipefail
cd "$(dirname "$0")/.."
npx esbuild preview/entry.tsx --bundle --minify --format=iife --jsx=automatic \
  --loader:.woff2=dataurl --loader:.woff=dataurl \
  --define:process.env.NODE_ENV='"production"' --outfile=build/preview.js --log-level=warning
{
  cat preview/shell.html
  printf '<style>'; cat build/preview.css; printf '</style>\n<script>'
  sed 's#</script#<\\/script#g' build/preview.js
  printf '</script>\n'
} > build/preview.html
ls -la build/preview.html
