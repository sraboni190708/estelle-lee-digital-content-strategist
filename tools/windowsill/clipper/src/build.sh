#!/bin/bash
# Builds the page reader for Windowsill (js/reader.js) and for the clipper (clipper/read.js), then zips the clipper.
# Run from this folder after: npm i defuddle esbuild
set -e; A="$(cd "${1:-../..}" && pwd)"; P=node_modules/defuddle/dist/removals/content-patterns.js
# Lists marked in read-src.js are part of the article, so the engine leaves them alone
grep -q 'KEEP' $P || sed -i "s|        const isDl = list.tagName === 'DL';|        if (list.closest('[data-defuddle]')) continue; // KEEP\n&|" $P; grep -q KEEP $P
npx esbuild read-src.js --bundle --format=esm --minify --target=es2022 --legal-comments=inline --log-level=error --outfile="$A/js/reader.js"
npx esbuild ext-src.js --bundle --format=iife --minify --target=es2022 --legal-comments=inline --log-level=error --outfile="$A/clipper/read.js"
T=$(mktemp -d); mkdir $T/windowsill-clipper; cp "$A"/clipper/*.* $T/windowsill-clipper/; rm -f "$A/clipper.zip"; (cd $T && zip -qrX - windowsill-clipper) > "$A/clipper.zip"; ls -la "$A/js/reader.js" "$A/clipper.zip"
