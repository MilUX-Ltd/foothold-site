// Post-deploy check: the deployed page returns 200, shows the Foothold marker,
// loads script only from the site itself, and carries every security header
// exactly as public/_headers sets it. A missing page must answer 404 with the
// same headers.
//
// The pipeline calls it from the deploy jobs, which run only while the
// DEPLOY_ENABLED repository variable is true.
// Usage: node scripts/check-deploy.mjs [--preview] <deployed-url>
//
// --preview is for pull request preview addresses only. Cloudflare previews
// ignore the assets setting not_found_handling: "404-page" and answer a missing
// path with a bare 404 that carries none of the site's headers
// (cloudflare/workers-sdk#16534, tracked in cloudflare/developer-platform#118).
// With --preview a missing page must still answer 404, but its headers are not
// compared. Production never passes the flag. Remove the flag, here and in the
// pipeline, once Cloudflare fixes it.
/* global setTimeout */
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const preview = args.includes('--preview');
const url = args.find((a) => !a.startsWith('--'));
if (!url || args.some((a) => a.startsWith('--') && a !== '--preview')) {
  console.error('Usage: node scripts/check-deploy.mjs [--preview] <deployed-url>');
  process.exit(2);
}

const expected = Object.fromEntries(
  readFileSync(new URL('../public/_headers', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => /^\s+[A-Za-z-]+:/.test(l))
    .map((l) => {
      const i = l.indexOf(':');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A newly bound custom domain has no DNS record or certificate for its first
// minute or two, and fetch throws until it does: retry for up to three minutes.
const firstFetch = async () => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, { redirect: 'follow' });
    } catch (error) {
      if (attempt >= 18) throw error;
      await wait(10000);
    }
  }
};

// A fresh deploy can take a few seconds to reach every Cloudflare location,
// so retry a 404 for up to a minute before judging the page.
let response = await firstFetch();
for (let attempt = 1; attempt <= 12 && response.status === 404; attempt++) {
  await wait(5000);
  response = await fetch(url, { redirect: 'follow' });
}
// A redeploy over an earlier version can keep serving the old one for a little
// while; retry until the headers match this build, for up to a minute.
const csp = expected['Content-Security-Policy'];
for (let attempt = 1; attempt <= 12 && response.status === 200 && response.headers.get('Content-Security-Policy') !== csp; attempt++) {
  await wait(5000);
  response = await fetch(url, { redirect: 'follow' });
}

const failures = [];
if (response.status !== 200) failures.push(`expected status 200, got ${response.status}`);
const body = await response.text();
if (!body.includes('Foothold')) failures.push('page body is missing the marker "Foothold"');
// Script is allowed only as a bundled module served by the site itself (CLAUDE.md):
// no inline script and no script from another host.
for (const tag of body.match(/<script\b[^>]*>/gi) ?? []) {
  const src = /\ssrc="([^"]*)"/i.exec(tag)?.[1];
  if (!src) failures.push(`page body holds an inline script: ${tag}`);
  else if (!src.startsWith('/') || src.startsWith('//')) failures.push(`page body loads a script from another host: ${tag}`);
}
const compare = (label, res) => {
  for (const [name, value] of Object.entries(expected)) {
    const actual = res.headers.get(name);
    if (actual !== value) failures.push(`${label}: header ${name}:\n  expected: ${value}\n  actual:   ${actual}`);
  }
};
compare('home page', response);

const missing = await fetch(new URL('/this-page-does-not-exist/', url), { redirect: 'follow' });
if (missing.status !== 404) failures.push(`a missing page should answer 404, got ${missing.status}`);
if (preview) {
  console.log('Preview: the missing page\'s headers are not compared (cloudflare/workers-sdk#16534).');
} else {
  compare('missing page', missing);
}

if (failures.length) {
  console.error(`Deploy check FAILED for ${url}\n\n${failures.join('\n')}`);
  process.exit(1);
}
console.log(`Deploy check passed for ${url}`);
