// The newer-release check (scripts/pack-release.mjs): it builds a release file only from a
// published release whose checksum list names the zip. No network.
import { describe, expect, it } from 'vitest';
import { compareVersions, releaseFor } from '../../scripts/pack-release.mjs';

const SHA = 'a'.repeat(64);
const sums = (text: string) => async () => new Response(text, { status: 200 });

describe('pack releases', () => {
  it('orders versions by number, not by text', () => {
    expect(compareVersions('2.10.0', '2.9.9')).toBeGreaterThan(0);
    expect(compareVersions('2.7.1', '2.7.1')).toBe(0);
    expect(compareVersions('2.7.0', '2.7.1')).toBeLessThan(0);
  });

  it('builds the release file from the release and its checksum list', async () => {
    const release = await releaseFor({ tag_name: 'v2.8.0', assets: [{ name: 'foothold-2.8.0.zip', size: 1234 }] }, sums(`${SHA}  foothold-2.8.0.zip\n`));
    expect(release).toEqual({
      status: 'released',
      version: '2.8.0',
      zip: 'https://github.com/MilUX-Ltd/foothold/releases/download/v2.8.0/foothold-2.8.0.zip',
      sha256: SHA,
      size_bytes: 1234,
    });
  });

  it('refuses a tag that is not a version, a release with no zip, and a checksum list that does not name it', async () => {
    await expect(releaseFor({ tag_name: 'latest', assets: [] }, sums(''))).rejects.toThrow(/not vX.Y.Z/);
    await expect(releaseFor({ tag_name: 'v2.8.0', assets: [] }, sums(''))).rejects.toThrow(/has no/);
    await expect(releaseFor({ tag_name: 'v2.8.0', assets: [{ name: 'foothold-2.8.0.zip', size: 1 }] }, sums(`${SHA}  other.zip\n`))).rejects.toThrow();
  });
});
