// Adds the Cloudflare Web Analytics counter on the live site only, so test
// runs, local builds and pull request previews are never counted (record
// 0009). The page carries the counter's config in a meta tag when a site
// token is set; with no tag this does nothing. The counter itself strips the
// query string before it reports a page.
export const LIVE_HOST = 'foothold.milux.co.uk';
export const COUNTER_SRC = 'https://static.cloudflareinsights.com/beacon.min.js';

interface Doc {
  querySelector(selector: string): { getAttribute(name: string): string | null } | null;
  createElement(tag: string): { defer: boolean; src: string; setAttribute(name: string, value: string): void };
  head: { appendChild(el: unknown): unknown };
}

/** Returns whether the counter was added. */
export function startCounter(doc: Doc = document as unknown as Doc, hostname: string = window.location.hostname): boolean {
  const config = doc.querySelector('meta[name="cf-beacon"]')?.getAttribute('content');
  if (!config || hostname !== LIVE_HOST) return false;
  const beacon = doc.createElement('script');
  beacon.defer = true;
  beacon.src = COUNTER_SRC;
  beacon.setAttribute('data-cf-beacon', config);
  doc.head.appendChild(beacon);
  return true;
}
