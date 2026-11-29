// Cloudflare Web Analytics: a count of visits that sets no cookie (record
// 0009). The site token is public: it appears in every page's HTML. Empty
// means no counter is rendered and the footer says nothing about counting.
// Set it from the snippet Cloudflare shows for foothold.milux.co.uk
// (Analytics, Web Analytics).
export const CF_BEACON_TOKEN = '93f0909a2c26481d8299e67d58034c69';

export function beaconConfig(token: string = CF_BEACON_TOKEN): string | null {
  return /^[a-f0-9]{32}$/.test(token) ? JSON.stringify({ token }) : null;
}
