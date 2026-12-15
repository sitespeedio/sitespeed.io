#!/usr/bin/env node
//
// Bundle waterfall-tools' core into a single-file IIFE that the report
// templates can pull in via a plain `<script>` tag. waterfall-tools'
// own published bundles target ES modules + chunked dynamic imports,
// which doesn't play nicely with the `file://` HTML reports we open
// straight from disk — a flat IIFE that exposes
// `globalThis.WaterfallTools` is the simplest contract.
//
// Run when bumping the waterfall-tools dependency or changing a patch in
// tools/waterfallToolsPatches.js:
//   npm run build:waterfall-tools
//
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { patches, version as patchedVersion } from './waterfallToolsPatches.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const outFile = path.join(
  repoRoot,
  'lib/plugins/html/assets/js/waterfall-tools.min.js'
);

// waterfall-tools' published browser bundle still references a handful
// of node:* modules behind runtime platform checks. They never execute
// in the browser path, but esbuild has to be told not to resolve them.
const externals = [
  'node:fs',
  'node:fs/promises',
  'node:os',
  'node:path',
  'node:stream',
  'node:url',
  'node:zlib'
];

// Apply our changes (tools/waterfallToolsPatches.js) to the npm code
const installed = JSON.parse(
  readFileSync(
    path.join(repoRoot, 'node_modules/waterfall-tools/package.json'),
    'utf8'
  )
).version;
if (installed !== patchedVersion) {
  throw new Error(
    `The patches in tools/waterfallToolsPatches.js are for waterfall-tools ${patchedVersion}, but ${installed} is installed. Check each patch against the new release and change the version there.`
  );
}
const found = new Map();
const applyPatches = {
  name: 'waterfall-tools-patches',
  setup(esbuild) {
    esbuild.onLoad(
      { filter: /node_modules[/\\]waterfall-tools[/\\]dist[/\\].*\.js$/ },
      args => {
        let contents = readFileSync(args.path, 'utf8');
        for (const patch of patches) {
          for (const [index, replacement] of patch.replacements.entries()) {
            const count = contents.split(replacement.find).length - 1;
            if (count === 0) continue;
            const key = `${patch.name} #${index + 1}`;
            found.set(key, (found.get(key) || 0) + count);
            contents = contents.replace(replacement.find, replacement.replace);
          }
        }
        return { contents, loader: 'js' };
      }
    );
  }
};

const result = await build({
  plugins: [applyPatches],
  write: false,
  stdin: {
    contents:
      `import { WaterfallTools } from 'waterfall-tools';\n` +
      `globalThis.WaterfallTools = WaterfallTools;\n`,
    resolveDir: repoRoot,
    sourcefile: 'waterfall-tools-entry.js'
  },
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  external: externals,
  outfile: outFile,
  legalComments: 'none'
});

// Write the bundle only when each change matched exactly once
for (const patch of patches) {
  for (const index of patch.replacements.keys()) {
    const key = `${patch.name} #${index + 1}`;
    if (found.get(key) !== 1) {
      throw new Error(
        `The waterfall-tools patch "${key}" matched ${found.get(key) || 0} times, not 1. Update it in tools/waterfallToolsPatches.js.`
      );
    }
  }
}
writeFileSync(outFile, result.outputFiles[0].contents);
console.log(
  'waterfall-tools bundle written to',
  path.relative(repoRoot, outFile)
);
