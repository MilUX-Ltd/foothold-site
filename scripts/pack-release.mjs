// Is there a newer pack release than the one data/release.json offers? And, when asked,
// write data/release.json for it.
//
//   node scripts/pack-release.mjs            # say what is offered and what is latest; exit 0
//   node scripts/pack-release.mjs --check    # exit 3 when a newer release exists
//   node scripts/pack-release.mjs --write    # write data/release.json for the latest release
//
// The version, the address and the size come from the pack's latest GitHub release, and
// the checksum from the SHA256SUMS.txt it publishes; the written file is checked against
// src/lib/release-schema.mjs and the published checksum before it is saved. The file still
// reaches the site only through a reviewed pull request (ADR 0006); the daily job in
// .github/workflows/pack-release.yml opens an issue so the maintainer knows to make one.
import { readFileSync, writeFileSync } from 'node:fs';
import { CHECKSUMS_FILE, validateRelease, zipAddress } from '../src/lib/release-schema.mjs';
import { verifyPublished } from './release-check.mjs';

const RELEASE_FILE = new URL('../data/release.json', import.meta.url);
const LATEST = 'https://api.github.com/repos/MilUX-Ltd/foothold/releases/latest';

function fail(message) {
  console.error(`pack-release: ${message}`);
  process.exit(1);
}

/** Compares two x.y.z versions. */
export function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

/**
 * Builds the release file for a GitHub release record.
 * @param {{ tag_name: string, assets: { name: string, size: number }[] }} latest
 * @param {(url: string) => Promise<Response>} fetchImpl
 */
export async function releaseFor(latest, fetchImpl = fetch) {
  const match = /^v(\d+\.\d+\.\d+)$/.exec(latest.tag_name ?? '');
  if (!match) throw new Error(`the latest release's tag "${latest.tag_name}" is not vX.Y.Z`);
  const version = match[1];
  const zipName = `foothold-${version}.zip`;
  const zip = (latest.assets ?? []).find((a) => a.name === zipName);
  if (!zip) throw new Error(`release ${version} has no ${zipName}`);
  const sumsUrl = zipAddress(version).replace(zipName, CHECKSUMS_FILE);
  const response = await fetchImpl(sumsUrl);
  if (!response.ok) throw new Error(`${sumsUrl} answered ${response.status}`);
  const line = (await response.text()).split('\n').find((l) => l.trim().endsWith(zipName));
  const sha256 = line?.trim().split(/\s+/)[0];
  const release = { status: 'released', version, zip: zipAddress(version), sha256, size_bytes: zip.size };
  const checked = validateRelease(release);
  if (!checked.ok) throw new Error(`the release file for ${version} does not meet the contract: ${checked.problems.join('; ')}`);
  const published = await verifyPublished(checked.release, fetchImpl);
  if (!published.ok) throw new Error(published.problem);
  return checked.release;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const offered = JSON.parse(readFileSync(RELEASE_FILE, 'utf8'));
  const response = await fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) fail(`${LATEST} answered ${response.status}`);
  const latest = await response.json();
  const latestVersion = String(latest.tag_name ?? '').replace(/^v/, '');
  const offeredVersion = offered.status === 'released' ? offered.version : 'none';
  const newer = offered.status !== 'released' || compareVersions(latestVersion, offered.version) > 0;
  console.log(`offered ${offeredVersion}, latest ${latestVersion}${newer ? ': a newer release is out' : ''}`);
  if (process.argv.includes('--write') && newer) {
    let release;
    try {
      release = await releaseFor(latest);
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error));
    }
    writeFileSync(RELEASE_FILE, `${JSON.stringify(release, null, 2)}\n`);
    console.log(`wrote data/release.json for ${release.version}`);
  }
  if (process.argv.includes('--check') && newer) process.exit(3);
}
