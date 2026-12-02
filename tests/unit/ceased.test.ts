// Ceased clusters (and anything else the pack marks "ceased"): still listed and
// readable, but left out of the counts, and marked "Ceased" where names are listed.
// The fixture has no ceased page, so these tests add a made-up one to a copy of it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ceasedIds, isCeased, type FootholdMap } from '../../src/lib/map';
import { groupPages } from '../../src/lib/pages';
import { validateMap } from '../../src/lib/map-schema.mjs';
import { validatePages } from '../../src/lib/pages-schema.mjs';
import { buildGraph, groupByKind, liveCount } from '../../src/lib/graph/model';
import { wheelLayout } from '../../src/lib/graph/view-wheel';
import { wholeMapLayout } from '../../src/lib/graph/view-whole-map';
import { listRoutes } from '../../src/lib/map';

const read = (name: string) => JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'));
const GONE = 'CRM/networks/Made-up Former Cluster';

/** The fixture with a second cluster, marked ceased, and its page. */
function withCeased() {
  const rawMap = read('foothold-map.json');
  rawMap.nodes.push({ id: GONE, layer: 'defence', kind: 'cluster', name: 'Made-up Former Cluster', path: `${GONE}.md`, status: 'ceased' });
  const mapResult = validateMap(rawMap);
  if (!mapResult.ok) throw new Error(mapResult.problems.join('; '));
  const rawPages = read('foothold-pages.json');
  rawPages.pages.push({ id: GONE, slug: 'crm-networks-made-up-former-cluster', path: `${GONE}.md`, title: 'Made-up Former Cluster', kind: 'cluster', body: '# Made-up Former Cluster\n\nA made-up cluster that has closed.', links: [] });
  const pagesResult = validatePages(rawPages, new Set<string>(mapResult.map.nodes.map((n: { id: string }) => n.id)));
  if (!pagesResult.ok) throw new Error(pagesResult.problems.join('; '));
  return { map: mapResult.map as FootholdMap, pages: pagesResult.pages };
}

describe('which pages have ceased', () => {
  it('reads the status the pack gives, not the name', () => {
    expect(isCeased({ status: 'ceased' })).toBe(true);
    expect(isCeased({ status: 'Ceased ' })).toBe(true);
    for (const status of ['active', 'pre-launch', 'under-consideration', 'superseded', undefined]) expect(isCeased({ status }), String(status)).toBe(false);
  });
  it('lists the ceased ids in the map', () => {
    const { map } = withCeased();
    expect([...ceasedIds(map)]).toEqual([GONE]);
    expect(ceasedIds(withCeased().map).has('CRM/networks/Example Regional Defence Cluster')).toBe(false);
  });
});

describe('the reference pages list', () => {
  it('keeps a ceased page in its group, marked, and leaves it out of the count', () => {
    const { map, pages } = withCeased();
    const clusters = groupPages(pages, ceasedIds(map)).find((g) => g.kind === 'cluster')!;
    expect(clusters.pages.map((p) => p.title)).toEqual(['Example Regional Defence Cluster', 'Made-up Former Cluster']);
    expect(clusters.pages.map((p) => p.ceased)).toEqual([false, true]);
    expect(clusters.count).toBe(1);
  });
  it('counts every page when nothing has ceased', () => {
    const { pages } = withCeased();
    for (const g of groupPages(pages)) expect(g.count).toBe(g.pages.length);
  });
});

describe('the map', () => {
  it('carries a ceased mark on the graph node, and leaves it out of the live count', () => {
    const { map } = withCeased();
    const graph = buildGraph(map);
    expect(graph.byId.get(GONE)!.ceased).toBe(true);
    expect(graph.byId.get('CRM/networks/Example Regional Defence Cluster')!.ceased).toBeUndefined();
    const clusters = groupByKind(graph).find((g) => g.kind === 'cluster')!;
    expect(clusters.nodes).toHaveLength(2);
    expect(liveCount(clusters.nodes)).toBe(1);
  });
  it('names the regional clusters on the wheel with the live count, while drawing every mark', () => {
    const { map } = withCeased();
    const graph = buildGraph(map);
    const wheel = wheelLayout(graph);
    expect(wheel.groups.find((g) => g.key === 'clusters')!.count).toBe(1);
    expect(wheel.marks.map((m) => m.id)).toContain(GONE);
    const whole = wholeMapLayout(graph, listRoutes(map));
    expect(whole.wheel.groups.find((g) => g.key === 'clusters')!.count).toBe(1);
  });
});
