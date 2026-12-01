import { describe, expect, it } from 'vitest';
import { fillPlaceholders, OWN_COMPANY } from '../../src/lib/map-placeholders.mjs';

describe("the pack's fill-in markers never reach the site", () => {
  const raw = {
    nodes: [
      { id: 'Context/{{pack_org}}', name: '{{pack_org}}', path: 'Context/{{pack_org}}.md', website: '{{pack_org_website}}' },
      { id: 'Context/MOD', name: 'MOD', website: 'https://www.gov.uk/mod' },
    ],
    edges: [{ from: 'Context/{{pack_org}}', to: 'Context/MOD' }],
  };
  const out = fillPlaceholders(raw) as typeof raw;

  it('names the reader\'s own company in words, the same way in every field', () => {
    expect(out.nodes[0]).toEqual({ id: `Context/${OWN_COMPANY}`, name: OWN_COMPANY, path: `Context/${OWN_COMPANY}.md` });
    expect(out.edges[0]!.from).toBe(out.nodes[0]!.id);
  });

  it('leaves out a value that is still a marker, and leaves everything else alone', () => {
    expect(JSON.stringify(out)).not.toMatch(/\{\{/);
    expect(out.nodes[1]).toEqual(raw.nodes[1]);
  });
});
