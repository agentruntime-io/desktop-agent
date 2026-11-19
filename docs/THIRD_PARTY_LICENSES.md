# Third-party licences

Runtime (production) dependencies of `@agentruntime-labs/desktop-agent` and their licences. Generated from `npm ls --omit=dev --all` on 2026-11-19 for version 0.3.0; regenerate before each release (see RELEASE-NPM.md). Development dependencies (TypeScript, Vitest, type packages) are not shipped and are not listed.

**Result: every runtime dependency is permissive (MIT, ISC, BSD-2/3-Clause, BlueOak-1.0.0, MIT AND Zlib). No GPL, AGPL, LGPL, MPL, SSPL or unknown licences.** No dependency ships an Apache `NOTICE` file (each installed package was checked for NOTICE/LICENSE/COPYING files), so the Apache-2.0 NOTICE obligation adds no third-party text to our NOTICE; the direct dependencies are listed there as a courtesy.

All of these are compatible with distributing this package under Apache-2.0. The package does not bundle or vendor dependency code: npm installs them next to it, each with its own licence file.

## Summary

| Licence | Packages |
|---|---|
| MIT | 149 |
| ISC | 13 |
| BSD-3-Clause | 4 |
| BSD-2-Clause | 1 |
| (MIT AND Zlib) | 1 |
| BlueOak-1.0.0 | 1 |
| **Total** | **169** |

## Direct dependencies

| Package | Version | Licence | Used for |
|---|---|---|---|
| @modelcontextprotocol/sdk | 1.29.0 | MIT | MCP server and the CLI's MCP client |
| koffi | 2.16.2 | MIT | Win32 FFI (user32, gdi32, ole32) |
| screenshot-desktop | 1.15.4 | MIT | full-screen capture (ships a small Windows helper script) |
| jimp | 1.6.1 | MIT | cropping, grid overlay, PNG encoding |
| zod | 4.4.3 | MIT | tool input/output schemas |

## Notes

- **screenshot-desktop** bundles `screenCapture_*.bat`, a self-compiling C# helper script. It is part of that MIT package and is not modified by us. On first use it writes a small compiled helper to `%TEMP%screenCapture`.
- **screenshot-desktop** publishes no LICENSE file in its npm tarball; its package.json and README declare MIT (copyright Ben Evans).
- **koffi** ships prebuilt native binaries for many platforms; only the `win32_*` ones are used here.
- **exif-parser** (transitive, via jimp) has no `license` field in its package.json but ships an MIT `LICENSE.md`.
- **@cfworker/json-schema** appears in `npm ls` as an optional dependency of the MCP SDK but is not installed. It is MIT on the npm registry.
- **pako** is `MIT AND Zlib`, both permissive.

## Full list (all runtime packages, direct and transitive)

| Package | Version | Licence |
|---|---|---|
| @borewit/text-codec | 0.2.2 | MIT |
| @cfworker/json-schema | undefined | MIT (see notes) |
| @hono/node-server | 1.19.14 | MIT |
| @jimp/core | 1.6.1 | MIT |
| @jimp/diff | 1.6.1 | MIT |
| @jimp/file-ops | 1.6.1 | MIT |
| @jimp/js-bmp | 1.6.1 | MIT |
| @jimp/js-gif | 1.6.1 | MIT |
| @jimp/js-jpeg | 1.6.1 | MIT |
| @jimp/js-png | 1.6.1 | MIT |
| @jimp/js-tiff | 1.6.1 | MIT |
| @jimp/plugin-blit | 1.6.1 | MIT |
| @jimp/plugin-blur | 1.6.1 | MIT |
| @jimp/plugin-circle | 1.6.1 | MIT |
| @jimp/plugin-color | 1.6.1 | MIT |
| @jimp/plugin-contain | 1.6.1 | MIT |
| @jimp/plugin-cover | 1.6.1 | MIT |
| @jimp/plugin-crop | 1.6.1 | MIT |
| @jimp/plugin-displace | 1.6.1 | MIT |
| @jimp/plugin-dither | 1.6.1 | MIT |
| @jimp/plugin-fisheye | 1.6.1 | MIT |
| @jimp/plugin-flip | 1.6.1 | MIT |
| @jimp/plugin-hash | 1.6.1 | MIT |
| @jimp/plugin-mask | 1.6.1 | MIT |
| @jimp/plugin-print | 1.6.1 | MIT |
| @jimp/plugin-quantize | 1.6.1 | MIT |
| @jimp/plugin-resize | 1.6.1 | MIT |
| @jimp/plugin-rotate | 1.6.1 | MIT |
| @jimp/plugin-threshold | 1.6.1 | MIT |
| @jimp/types | 1.6.1 | MIT |
| @jimp/utils | 1.6.1 | MIT |
| @modelcontextprotocol/sdk | 1.29.0 | MIT |
| @tokenizer/inflate | 0.4.1 | MIT |
| @tokenizer/token | 0.3.0 | MIT |
| @types/node | 16.9.1 | MIT |
| accepts | 2.0.0 | MIT |
| ajv | 8.20.0 | MIT |
| ajv-formats | 3.0.1 | MIT |
| any-base | 1.1.0 | MIT |
| await-to-js | 3.0.0 | MIT |
| balanced-match | 1.0.2 | MIT |
| bmp-ts | 1.0.9 | MIT |
| body-parser | 2.3.0 | MIT |
| brace-expansion | 1.1.15 | MIT |
| bytes | 3.1.2 | MIT |
| call-bind-apply-helpers | 1.0.2 | MIT |
| call-bound | 1.0.4 | MIT |
| concat-map | 0.0.1 | MIT |
| content-disposition | 1.1.0 | MIT |
| content-type | 1.0.5 | MIT |
| content-type | 2.0.0 | MIT |
| cookie | 0.7.2 | MIT |
| cookie-signature | 1.2.2 | MIT |
| cors | 2.8.6 | MIT |
| cross-spawn | 7.0.6 | MIT |
| debug | 4.4.3 | MIT |
| depd | 2.0.0 | MIT |
| dunder-proto | 1.0.1 | MIT |
| ee-first | 1.1.1 | MIT |
| encodeurl | 2.0.0 | MIT |
| es-define-property | 1.0.1 | MIT |
| es-errors | 1.3.0 | MIT |
| es-object-atoms | 1.1.2 | MIT |
| escape-html | 1.0.3 | MIT |
| etag | 1.8.1 | MIT |
| eventsource | 3.0.7 | MIT |
| eventsource-parser | 3.1.0 | MIT |
| exif-parser | 0.1.12 | MIT (see notes) |
| express | 5.2.1 | MIT |
| express-rate-limit | 8.5.2 | MIT |
| fast-deep-equal | 3.1.3 | MIT |
| fast-uri | 3.1.2 | BSD-3-Clause |
| file-type | 21.3.4 | MIT |
| finalhandler | 2.1.1 | MIT |
| forwarded | 0.2.0 | MIT |
| fresh | 2.0.0 | MIT |
| fs.realpath | 1.0.0 | ISC |
| function-bind | 1.1.2 | MIT |
| get-intrinsic | 1.3.0 | MIT |
| get-proto | 1.0.1 | MIT |
| gifwrap | 0.10.1 | MIT |
| glob | 7.2.3 | ISC |
| gopd | 1.2.0 | MIT |
| has-symbols | 1.1.0 | MIT |
| hasown | 2.0.4 | MIT |
| hono | 4.12.25 | MIT |
| http-errors | 2.0.1 | MIT |
| iconv-lite | 0.7.2 | MIT |
| ieee754 | 1.2.1 | BSD-3-Clause |
| image-q | 4.0.0 | MIT |
| inflight | 1.0.6 | ISC |
| inherits | 2.0.4 | ISC |
| ip-address | 10.2.0 | MIT |
| ipaddr.js | 1.9.1 | MIT |
| is-promise | 4.0.0 | MIT |
| isexe | 2.0.0 | ISC |
| jimp | 1.6.1 | MIT |
| jose | 6.2.3 | MIT |
| jpeg-js | 0.4.4 | BSD-3-Clause |
| json-schema-traverse | 1.0.0 | MIT |
| json-schema-typed | 8.0.2 | BSD-2-Clause |
| koffi | 2.16.2 | MIT |
| math-intrinsics | 1.1.0 | MIT |
| media-typer | 1.1.0 | MIT |
| merge-descriptors | 2.0.0 | MIT |
| mime | 3.0.0 | MIT |
| mime-db | 1.54.0 | MIT |
| mime-types | 3.0.2 | MIT |
| minimatch | 3.1.5 | ISC |
| minimist | 1.2.8 | MIT |
| mkdirp | 0.5.6 | MIT |
| ms | 2.1.3 | MIT |
| negotiator | 1.0.0 | MIT |
| object-assign | 4.1.1 | MIT |
| object-inspect | 1.13.4 | MIT |
| omggif | 1.0.10 | MIT |
| on-finished | 2.4.1 | MIT |
| once | 1.4.0 | ISC |
| pako | 1.0.11 | (MIT AND Zlib) |
| parse-bmfont-ascii | 1.0.6 | MIT |
| parse-bmfont-binary | 1.0.6 | MIT |
| parse-bmfont-xml | 1.1.6 | MIT |
| parseurl | 1.3.3 | MIT |
| path-is-absolute | 1.0.1 | MIT |
| path-key | 3.1.1 | MIT |
| path-to-regexp | 8.4.2 | MIT |
| pixelmatch | 5.3.0 | ISC |
| pkce-challenge | 5.0.1 | MIT |
| pngjs | 6.0.0 | MIT |
| pngjs | 7.0.0 | MIT |
| proxy-addr | 2.0.7 | MIT |
| qs | 6.15.2 | BSD-3-Clause |
| range-parser | 1.2.1 | MIT |
| raw-body | 3.0.2 | MIT |
| require-from-string | 2.0.2 | MIT |
| rimraf | 2.6.3 | ISC |
| router | 2.2.0 | MIT |
| safer-buffer | 2.1.2 | MIT |
| sax | 1.6.0 | BlueOak-1.0.0 |
| screenshot-desktop | 1.15.4 | MIT |
| send | 1.2.1 | MIT |
| serve-static | 2.2.1 | MIT |
| setprototypeof | 1.2.0 | ISC |
| shebang-command | 2.0.0 | MIT |
| shebang-regex | 3.0.0 | MIT |
| side-channel | 1.1.1 | MIT |
| side-channel-list | 1.0.1 | MIT |
| side-channel-map | 1.0.1 | MIT |
| side-channel-weakmap | 1.0.2 | MIT |
| simple-xml-to-json | 1.2.7 | MIT |
| statuses | 2.0.2 | MIT |
| strtok3 | 10.3.5 | MIT |
| temp | 0.9.4 | MIT |
| tinycolor2 | 1.6.0 | MIT |
| toidentifier | 1.0.1 | MIT |
| token-types | 6.1.2 | MIT |
| type-is | 2.1.0 | MIT |
| uint8array-extras | 1.5.0 | MIT |
| unpipe | 1.0.0 | MIT |
| utif2 | 4.1.0 | MIT |
| vary | 1.1.2 | MIT |
| which | 2.0.2 | ISC |
| wrappy | 1.0.2 | ISC |
| xml-parse-from-string | 1.0.1 | MIT |
| xml2js | 0.5.0 | MIT |
| xmlbuilder | 11.0.1 | MIT |
| zod | 4.4.3 | MIT |
| zod | 3.25.76 | MIT |
| zod-to-json-schema | 3.25.2 | ISC |
