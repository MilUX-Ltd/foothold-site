// Build step: fetch the Foothold map file from the public pack repository,
// check it against the contract in src/lib/map-schema.mjs and write the checked
// copy to .foothold/foothold-map.json (git-ignored; the build reads it).
//
// Then the release the install page offers: read data/release.json, check it
// against src/lib/release-schema.mjs and, if it names a release, fetch the
// checksum list that release publishes and compare. The checked copy goes to
// .foothold/release.json. When the file says there is no release yet, nothing
// is fetched for it.
//
// Then the text of the reference pages (ADR 0010): data/foothold-pages.json from the same
// ref, checked against src/lib/pages-schema.mjs and the checked map, and written to
// .foothold/foothold-pages.json. A release that predates the pages file gives no pages.
//
// FOOTHOLD_DATA_REF   the branch, tag or commit of MilUX-Ltd/foothold to read. Default: the
//                     tag of the release data/release.json names (vX.Y.Z), so the map and the
//                     pages are those of the zip the install page offers; main when there is
//                     no release yet.
// FOOTHOLD_DATA_SOURCE=fixture   read tests/fixtures/foothold-map.json and
//                     tests/fixtures/foothold-pages.json instead; no network
// FOOTHOLD_RELEASE_SOURCE=fixture   read tests/fixtures/release.json, and compare it with
//                     tests/fixtures/release-SHA256SUMS.txt; no network
// FOOTHOLD_RELEASE_SOURCE=none   build as if there were no release yet, whatever
//                     data/release.json says; no network. For the browser tests.
//
// A malformed or refused file, or a published checksum that differs from the
// committed one, stops the build with a non-zero exit, so a bad file or a
// replaced zip can never reach the site.
// Usage: node scripts/fetch-data.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { validateMap } from '../src/lib/map-schema.mjs';
import { fillPlaceholders } from '../src/lib/map-placeholders.mjs';
import { validatePages } from '../src/lib/pages-schema.mjs';
import { compareChecksum, validateRelease } from '../src/lib/release-schema.mjs';
import { verifyPublished } from './release-check.mjs';

const OUT_DIR = new URL('../.foothold/', import.meta.url);
const OUT_FILE = new URL('foothold-map.json', OUT_DIR);
const FIXTURE = new URL('../tests/fixtures/foothold-map.json', import.meta.url);
const PAGES_OUT_FILE = new URL('foothold-pages.json', OUT_DIR);
const PAGES_FIXTURE = new URL('../tests/fixtures/foothold-pages.json', import.meta.url);
const RELEASE_OUT_FILE = new URL('release.json', OUT_DIR);
const RELEASE_FILE = new URL('../data/release.json', import.meta.url);
const RELEASE_FIXTURE = new URL('../tests/fixtures/release.json', import.meta.url);
const SUMS_FIXTURE = new URL('../tests/fixtures/release-SHA256SUMS.txt', import.meta.url);
const REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/;

function fail(message) {
  console.error(`Foothold data refused: ${message}`);
  process.exit(1);
}

// The release.
const releaseFixture = process.env.FOOTHOLD_RELEASE_SOURCE === 'fixture';
const releaseNone = process.env.FOOTHOLD_RELEASE_SOURCE === 'none';
const releaseLabel = releaseNone ? 'FOOTHOLD_RELEASE_SOURCE=none' : releaseFixture ? 'tests/fixtures/release.json' : 'data/release.json';
let rawRelease;
try {
  rawRelease = releaseNone ? { status: 'none' } : JSON.parse(readFileSync(releaseFixture ? RELEASE_FIXTURE : RELEASE_FILE, 'utf8'));
} catch {
  fail(`${releaseLabel} could not be read as JSON`);
}
const checkedRelease = validateRelease(rawRelease);
if (!checkedRelease.ok) fail(`${releaseLabel} does not meet the contract:\n${checkedRelease.problems.map((p) => `  - ${p}`).join('\n')}`);
const { release } = checkedRelease;
if (release.status === 'released') {
  const compared = releaseFixture ? compareChecksum(release, readFileSync(SUMS_FIXTURE, 'utf8')) : await verifyPublished(release);
  if (!compared.ok) fail(`release ${release.version}: ${compared.problem}. Nothing is published until data/release.json and the release agree.`);
}
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(RELEASE_OUT_FILE, JSON.stringify(release));
console.log(
  release.status === 'released'
    ? `Foothold release ok: ${release.version}, checksum matches the published one (from ${releaseLabel}${releaseFixture ? ' and its fixture checksum list' : ''}).`
    : `Foothold release: none yet (from ${releaseLabel}); nothing fetched.`,
);

const ref = process.env.FOOTHOLD_DATA_REF || (release.status === 'released' ? `v${release.version}` : 'main');
if (!REF_PATTERN.test(ref) || ref.includes('..')) fail(`FOOTHOLD_DATA_REF "${ref}" is not a plain branch, tag or commit name`);

/** Reads one data file from the pack at the ref, or its fixture. Returns null for a 404 when `optional`. */
async function readSource(file, fixture, optional = false) {
  if (process.env.FOOTHOLD_DATA_SOURCE === 'fixture') {
    return { label: `tests/fixtures/${file}`, text: readFileSync(fixture, 'utf8') };
  }
  const url = `https://raw.githubusercontent.com/MilUX-Ltd/foothold/${ref}/data/${file}`;
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  } catch (error) {
    fail(`could not fetch ${url}: ${error instanceof Error ? error.message : error}`);
  }
  if (optional && response.status === 404) return null;
  if (!response.ok) fail(`${url} answered ${response.status}`);
  return { label: url, text: await response.text() };
}

const { label, text } = await readSource('foothold-map.json', FIXTURE);
let raw;
try {
  raw = fillPlaceholders(JSON.parse(text));
} catch {
  fail(`${label} is not valid JSON`);
}
const result = validateMap(raw);
if (!result.ok) {
  const shown = result.problems.slice(0, 10).map((p) => `  - ${p}`).join('\n');
  const more = result.problems.length > 10 ? `\n  ... and ${result.problems.length - 10} more` : '';
  fail(`${label} does not meet the contract:\n${shown}${more}`);
}
mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT_FILE, JSON.stringify(result.map));
const { map } = result;
console.log(`Foothold data ok: ${map.nodes.length} nodes, ${map.edges.length} edges, ${map.routes.length} routes, pack ${map.pack_version}, schema ${map.schema_version} (from ${label}).`);


// The pages.
const pagesSource = await readSource('foothold-pages.json', PAGES_FIXTURE, true);
let pages;
if (pagesSource === null) {
  pages = { schema_version: '1.0.0', pack_version: map.pack_version, pages: [], withheld: [] };
  console.log(`Foothold pages: none at ${ref}; the release predates the pages file.`);
} else {
  let rawPages;
  try {
    rawPages = JSON.parse(pagesSource.text);
  } catch {
    fail(`${pagesSource.label} is not valid JSON`);
  }
  const checkedPages = validatePages(rawPages, new Set(map.nodes.map((n) => n.id)));
  if (!checkedPages.ok) {
    const shown = checkedPages.problems.slice(0, 10).map((p) => `  - ${p}`).join('\n');
    fail(`${pagesSource.label} does not meet the contract:\n${shown}`);
  }
  pages = checkedPages.pages;
  if (pages.pack_version !== map.pack_version) fail(`the pages file is for pack ${pages.pack_version} and the map for ${map.pack_version}`);
  console.log(`Foothold pages ok: ${pages.pages.length} served, ${pages.withheld.length} withheld (from ${pagesSource.label}).`);
}
writeFileSync(PAGES_OUT_FILE, JSON.stringify(pages));
