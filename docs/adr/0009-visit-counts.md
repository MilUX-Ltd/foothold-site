# 0009: Visits are counted with Cloudflare Web Analytics

Status: accepted, 29 November 2026.

## Context

The site was built to load nothing from any other host. The maintainer wants to see how many people visit. The Tally and Alexandria sites already count visits with Cloudflare Web Analytics, which sets no cookie.

## Decision

- Pages carry Cloudflare Web Analytics, as Tally and Alexandria do. A small loader in this site's own bundle (`src/scripts/analytics/counter.ts`) adds Cloudflare's script on foothold.milux.co.uk only, so test runs, local builds and pull request previews are never counted.
- The loader is a bundled module like the site's other script, so the build's script check still holds. It reads the counter's config from a meta tag the page carries when a token is set.
- The site token is public and lives in `src/lib/analytics.ts`. While it is empty no counter is rendered.
- The content security policy allows the counter's script host and the host it reports to, and no other.
- With a token, the footer says that the site sets no cookies and that visits are counted with Cloudflare Web Analytics, which uses no cookies.

## Alternatives

- Cloudflare's own traffic figures for the domain, with no script. They need no change, but they count requests by address and include crawlers, so they overstate people.
- An analytics service behind a consent banner. It sets cookies and would count only people who accept.

## Consequences

- The site now makes a request to another host on the live address. This is the only one.
- No cookie is set and no visitor data is stored by this site.
- Revisit if the counter starts to set a cookie, or if more than a count of visits is wanted.
