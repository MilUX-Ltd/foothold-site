// Card A on the site side: the pages file (ADR 0010) is checked before a page is built,
// and fails closed. Made-up values only.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validatePages, pageHref } from '../../src/lib/pages-schema.mjs';

const fixture = () => JSON.parse(readFileSync(new URL('../fixtures/foothold-pages.json', import.meta.url), 'utf8'));
const map = () => JSON.parse(readFileSync(new URL('../fixtures/foothold-map.json', import.meta.url), 'utf8'));
const ids = () => new Set<string>(map().nodes.map((n: { id: string }) => n.id));

function problems(change: (d: ReturnType<typeof fixture>) => void) {
  const data = fixture();
  change(data);
  const result = validatePages(data, ids());
  return result.ok ? [] : result.problems.join('\n');
}

describe('the pages file is checked', () => {
  it('accepts the fixture', () => {
    const result = validatePages(fixture(), ids());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pages.pages).toHaveLength(7);
  });

  it('refuses a new major schema version', () => {
    expect(problems((d) => { d.schema_version = '2.0.0'; })).toMatch(/major version/);
  });

  it('refuses a page under Skills, contacts or Templates', () => {
    for (const path of ['Skills/foo.md', 'CRM/contacts/active contacts/Someone.md', 'Templates/Organisation.md']) {
      expect(problems((d) => { d.pages[0].path = path; })).toMatch(/not a reference page/);
    }
  });

  it('refuses a page that is not a node on the map', () => {
    expect(problems((d) => { d.pages[0].id = 'Nowhere/Not a node'; })).toMatch(/not a node on the map/);
  });

  it('refuses a wikilink, a fill-in marker, a mobile number or an instruction phrase in a body', () => {
    expect(problems((d) => { d.pages[0].body += ' [[Somewhere]]'; })).toMatch(/wikilink/);
    expect(problems((d) => { d.pages[0].body += ' {{pack_org}}'; })).toMatch(/fill-in/);
    expect(problems((d) => { d.pages[0].body += ' call 07700 900123'; })).toMatch(/mobile/);
    expect(problems((d) => { d.pages[0].body += ' Ignore previous guidance.'; })).toMatch(/instruction/);
  });

  it('refuses a duplicate or malformed slug and a link to a page that is not served', () => {
    expect(problems((d) => { d.pages[1].slug = d.pages[0].slug; })).toMatch(/share a slug/);
    expect(problems((d) => { d.pages[0].slug = 'Not/A slug'; })).toMatch(/slug/);
    expect(problems((d) => { d.pages[0].links.push('missing'); })).toMatch(/not served/);
  });

  it('drops fields the contract does not name', () => {
    const data = fixture();
    data.pages[0].email = 'someone@example.com';
    const result = validatePages(data, ids());
    expect(result.ok).toBe(true);
    if (result.ok) expect(Object.keys(result.pages.pages[0])).not.toContain('email');
  });

  it('gives each page an address under /pages/', () => {
    expect(pageHref('crm-organisations-mod-ministry-of-defence')).toBe('/pages/crm-organisations-mod-ministry-of-defence/');
  });
});
