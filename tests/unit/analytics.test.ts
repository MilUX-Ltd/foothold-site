// The visit counter: its page config and the loader that adds it (record 0009).
import { describe, expect, it } from 'vitest';
import { CF_BEACON_TOKEN, beaconConfig } from '../../src/lib/analytics';
import { LIVE_HOST, startCounter } from '../../src/scripts/analytics/counter';

describe('the counter config', () => {
  it('renders nothing until a valid site token is set', () => {
    expect(beaconConfig('')).toBeNull();
    expect(beaconConfig('not-a-token')).toBeNull();
    expect(beaconConfig('"><script>')).toBeNull();
  });
  it('carries only the token', () => {
    const token = '0123456789abcdef0123456789abcdef';
    expect(JSON.parse(beaconConfig(token) ?? '{}')).toEqual({ token });
  });
  it('holds either no token or a well-formed one', () => {
    expect(CF_BEACON_TOKEN).toMatch(/^([a-f0-9]{32})?$/);
  });
});

function run(hostname: string, config: string | null) {
  const added: { src: string; defer: boolean; attrs: Record<string, string> }[] = [];
  const doc = {
    querySelector: (selector: string) => (selector === 'meta[name="cf-beacon"]' && config !== null ? { getAttribute: () => config } : null),
    createElement: () => ({
      src: '',
      defer: false,
      attrs: {} as Record<string, string>,
      setAttribute(k: string, v: string) { this.attrs[k] = v; },
    }),
    head: { appendChild: (el: unknown) => added.push(el as (typeof added)[number]) },
  };
  return { started: startCounter(doc, hostname), added };
}

const config = JSON.stringify({ token: '0123456789abcdef0123456789abcdef' });

describe('the counter loader', () => {
  it('adds the counter on foothold.milux.co.uk with the page config', () => {
    const { started, added } = run(LIVE_HOST, config);
    expect(started).toBe(true);
    expect(added).toHaveLength(1);
    expect(added[0].src).toBe('https://static.cloudflareinsights.com/beacon.min.js');
    expect(added[0].defer).toBe(true);
    expect(added[0].attrs['data-cf-beacon']).toBe(config);
  });
  it('adds nothing on previews, local builds or test servers', () => {
    for (const host of ['localhost', '127.0.0.1', 'foothold-site.example.workers.dev', 'tally.milux.co.uk']) {
      expect(run(host, config).added).toHaveLength(0);
    }
  });
  it('adds nothing when the page carries no config', () => {
    expect(run(LIVE_HOST, null).added).toHaveLength(0);
  });
});
