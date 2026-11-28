// The map on a phone: which view it opens on, how the address is written when
// that view is not the whole map, which of the whole map's labels a small
// screen shows, and which page a tap means.
import { describe, expect, it } from 'vitest';
import { cullLabels, nearestWithin, TAP_RADIUS, type CullItem } from '../../src/lib/graph/labels';
import { DEFAULT_STATE, PHONE_VIEW, queryToState, startView, stateToQuery, type MapState } from '../../src/lib/graph/url-state';

type Box = [number, number, number, number];
const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

describe('the view the explorer opens on', () => {
  it('is "At a glance" on a phone with nothing in the address', () => {
    expect(PHONE_VIEW).toBe('glance');
    expect(startView('', true)).toBe('glance');
    expect(startView('?', true)).toBe('glance');
  });

  it('is the whole map on a wide screen, whatever the address', () => {
    expect(startView('', false)).toBe('map');
    expect(startView('?view=glance', false)).toBe('map');
  });

  it('leaves an address that names a view, a page, a path or a job to say what opens', () => {
    for (const search of ['?view=buyers', '?view=map', '?node=CRM', '?from=CRM&to=.', '?route=x', '?view=3d']) {
      expect(startView(search, true), search).toBe('map');
    }
  });

  it('ignores keys it does not know', () => {
    expect(startView('?colour=red', true)).toBe('glance');
  });
});

describe('the address when the explorer opened on another view', () => {
  const has = (id: string) => ['CRM', '.'].includes(id);
  const phone = (state: MapState) => stateToQuery(state, 'glance');

  it('writes nothing while the phone shows its own first view with nothing chosen', () => {
    expect(phone({ ...DEFAULT_STATE, view: 'glance' })).toBe('');
  });

  it('names the view once anything else is in the address, so it reopens the same', () => {
    const query = phone({ ...DEFAULT_STATE, view: 'glance', node: 'CRM' });
    expect(new URLSearchParams(query).get('view')).toBe('glance');
    expect(startView(query, true)).toBe('map');
    expect(queryToState(query, has)).toEqual({ ...DEFAULT_STATE, view: 'glance', node: 'CRM' });
  });

  it('names the whole map when it is chosen on its own, and not when a page already says so', () => {
    expect(phone({ ...DEFAULT_STATE, view: 'map' })).toBe('?view=map');
    expect(queryToState('?view=map', has).view).toBe('map');
    expect(new URLSearchParams(phone({ ...DEFAULT_STATE, view: 'map', node: 'CRM' })).get('view')).toBeNull();
  });

  it('is unchanged on a wide screen', () => {
    for (const state of [DEFAULT_STATE, { ...DEFAULT_STATE, view: 'glance' as const }, { ...DEFAULT_STATE, node: 'CRM' }, { ...DEFAULT_STATE, view: 'network' as const, mode: '3d' as const }]) {
      expect(stateToQuery(state, 'map')).toBe(stateToQuery(state));
    }
  });
});

describe('labels on a small screen', () => {
  const item = (id: string, box: Box, priority: number): CullItem => ({ id, box, priority });

  it('keeps no label that runs past the edge of the screen', () => {
    const kept = cullLabels([item('in', [10, 10, 100, 25], 1), item('right', [300, 10, 420, 25], 9), item('left', [-5, 40, 60, 55], 9), item('low', [10, 650, 90, 670], 9)], { bounds: [0, 0, 390, 664] });
    expect([...kept]).toEqual(['in']);
  });

  it('never keeps two that overlap, and gives the place to the more important', () => {
    const kept = cullLabels([item('minor', [10, 10, 100, 25], 1), item('major', [50, 15, 160, 30], 5), item('apart', [200, 100, 260, 115], 2)], { bounds: [0, 0, 390, 664] });
    expect(kept.has('major')).toBe(true);
    expect(kept.has('minor')).toBe(false);
    expect(kept.has('apart')).toBe(true);
  });

  it('keeps at most the number asked for, most important first, the same whatever the order', () => {
    const items = Array.from({ length: 30 }, (_, i) => item(`l${String(i).padStart(2, '0')}`, [0, i * 20, 50, i * 20 + 15], i % 7));
    const kept = cullLabels(items, { bounds: [0, 0, 400, 700], max: 5 });
    expect(kept.size).toBe(5);
    expect([...cullLabels([...items].reverse(), { bounds: [0, 0, 400, 700], max: 5 })]).toEqual([...kept]);
    const lowest = Math.min(...[...kept].map((id) => items.find((x) => x.id === id)!.priority));
    expect(items.filter((x) => !kept.has(x.id)).every((x) => x.priority <= lowest)).toBe(true);
  });

  it('keeps clear of boxes it is told to avoid', () => {
    const kept = cullLabels([item('a', [10, 10, 100, 25], 3)], { bounds: [0, 0, 390, 664], avoid: [[0, 0, 390, 30]] });
    expect(kept.size).toBe(0);
  });

  it('leaves a crowd of labels readable', () => {
    const items: CullItem[] = [];
    for (let i = 0; i < 200; i++) {
      const x = (i * 37) % 380;
      const y = (i * 53) % 640;
      items.push(item(`n${i}`, [x - 20, y, x + 60, y + 15], i % 11));
    }
    const kept = [...cullLabels(items, { bounds: [0, 0, 390, 664] })].map((id) => items.find((x) => x.id === id)!);
    expect(kept.length).toBeGreaterThan(5);
    for (let i = 0; i < kept.length; i++) {
      expect(kept[i].box[0]).toBeGreaterThanOrEqual(0);
      expect(kept[i].box[2]).toBeLessThanOrEqual(390);
      for (let j = i + 1; j < kept.length; j++) expect(overlaps(kept[i].box, kept[j].box)).toBe(false);
    }
  });
});

describe('which page a tap means', () => {
  const points = [
    { id: 'a', x: 100, y: 100 },
    { id: 'b', x: 130, y: 100 },
    { id: 'c', x: 300, y: 400 },
  ];

  it('reaches a finger’s width: 22 points either side, a 44 point target', () => {
    expect(TAP_RADIUS).toBe(22);
  });

  it('is the nearest page within reach', () => {
    expect(nearestWithin(points, 108, 104)).toBe('a');
    expect(nearestWithin(points, 122, 96)).toBe('b');
    expect(nearestWithin(points, 300, 421)).toBe('c');
  });

  it('is nothing when no page is within reach', () => {
    expect(nearestWithin(points, 300, 423)).toBeNull();
    expect(nearestWithin([], 0, 0)).toBeNull();
    expect(nearestWithin(points, 200, 250, 5)).toBeNull();
  });

  it('breaks a tie by id, so the same tap always means the same page', () => {
    expect(nearestWithin(points, 115, 100)).toBe('a');
    expect(nearestWithin([...points].reverse(), 115, 100)).toBe('a');
  });
});
