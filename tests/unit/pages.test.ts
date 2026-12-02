// The reference pages' logic: link handling, parsing and grouping. No browser.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { groupPages, linkTarget, pageAddresses, parseBody } from '../../src/lib/pages';
import { validatePages } from '../../src/lib/pages-schema.mjs';

const map = JSON.parse(readFileSync(new URL('../fixtures/foothold-map.json', import.meta.url), 'utf8'));
const raw = JSON.parse(readFileSync(new URL('../fixtures/foothold-pages.json', import.meta.url), 'utf8'));
const checked = validatePages(raw, new Set<string>(map.nodes.map((n: { id: string }) => n.id)));
if (!checked.ok) throw new Error('the fixture should be accepted');
const pages = checked.pages;
const slugs = new Set(pages.pages.map((p) => p.slug));

describe('links in pack text', () => {
  it('sends a served page link to its page', () => {
    expect(linkTarget('page:crm-organisations-mod-ministry-of-defence', slugs)).toEqual({ kind: 'page', href: '/pages/crm-organisations-mod-ministry-of-defence/' });
  });
  it('shows a link to a page that is not served as text', () => {
    expect(linkTarget('page:missing', slugs)).toEqual({ kind: 'text' });
  });
  it('keeps web and mail links, and shows anything else as text', () => {
    expect(linkTarget('https://www.gov.uk/', slugs).kind).toBe('external');
    expect(linkTarget('mailto:enquiries@example.gov.uk', slugs).kind).toBe('external');
    for (const url of ['javascript:alert(1)', 'data:text/html,x', '/local', 'Ministry of Defence.md']) {
      expect(linkTarget(url, slugs), url).toEqual({ kind: 'text' });
    }
  });
});

describe('parsing', () => {
  it('reads tables and keeps raw HTML as an html node, which the renderer shows as text', () => {
    const mod = pages.pages.find((p) => p.slug === 'crm-organisations-mod-ministry-of-defence')!;
    const tree = parseBody(mod.body);
    const types = new Set<string>();
    const walk = (n: { type: string; children?: unknown[] }) => { types.add(n.type); (n.children as typeof n[] | undefined)?.forEach(walk); };
    walk(tree);
    expect(types).toContain('table');
    expect(types).toContain('html');
  });
});

describe('addresses and groups', () => {
  it('gives every served page an address, by node id', () => {
    const addresses = pageAddresses(pages);
    expect(addresses.size).toBe(pages.pages.length);
    expect(addresses.get('CRM/organisations/mod/Ministry of Defence')).toBe('/pages/crm-organisations-mod-ministry-of-defence/');
  });
  it('groups pages by kind, in name order', () => {
    const groups = groupPages(pages);
    expect(groups.map((g) => g.kind)).toEqual([...groups.map((g) => g.kind)].sort((a, b) => a.localeCompare(b, 'en-GB')));
    expect(groups.reduce((n, g) => n + g.pages.length, 0)).toBe(pages.pages.length);
  });
});
