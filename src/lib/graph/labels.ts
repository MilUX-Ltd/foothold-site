// Where the map's labels go. Pure arithmetic over boxes, so it is tested
// without a canvas; the renderer measures the text and draws what comes back.
//
// Labels are placed in order of priority (the larger node first), each in the
// first of four places beside its mark that is clear: above, below, to the
// right, to the left. A label that finds no clear place is left out, never
// drawn over another. Zooming in spreads the marks, so more labels find room.
// Ties are broken by id, so the same input gives the same labels in any order.

/** [left, top, right, bottom] in screen pixels. */
export type Box = [number, number, number, number];

export interface LabelRequest {
  id: string;
  /** The mark's centre and radius on screen. */
  x: number;
  y: number;
  r: number;
  /** The measured text. */
  width: number;
  height: number;
  priority: number;
}

export type LabelSide = 'above' | 'below' | 'right' | 'left';

export interface PlacedLabel {
  id: string;
  side: LabelSide;
  /** The box the label takes, halo included. */
  box: Box;
  /** Where to draw the text: its centre line and alignment. */
  textX: number;
  textY: number;
  align: 'center' | 'left' | 'right';
}

export interface PlaceOptions {
  /** Boxes no label may cover, such as the marks of other nodes. */
  obstacles?: readonly Box[];
  /** A box every label must stay inside, such as the visible canvas. */
  bounds?: Box;
  /** Space between a mark and its label. */
  gap?: number;
}

const SIDES: readonly LabelSide[] = ['above', 'below', 'right', 'left'];

function candidate(req: LabelRequest, side: LabelSide, gap: number): PlacedLabel {
  const { x, y, r, width: w, height: h } = req;
  if (side === 'above') {
    const cy = y - r - gap - h / 2;
    return { id: req.id, side, box: [x - w / 2, cy - h / 2, x + w / 2, cy + h / 2], textX: x, textY: cy, align: 'center' };
  }
  if (side === 'below') {
    const cy = y + r + gap + h / 2;
    return { id: req.id, side, box: [x - w / 2, cy - h / 2, x + w / 2, cy + h / 2], textX: x, textY: cy, align: 'center' };
  }
  if (side === 'right') {
    const left = x + r + gap;
    return { id: req.id, side, box: [left, y - h / 2, left + w, y + h / 2], textX: left, textY: y, align: 'left' };
  }
  const right = x - r - gap;
  return { id: req.id, side, box: [right - w, y - h / 2, right, y + h / 2], textX: right, textY: y, align: 'right' };
}

const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const inside = (a: Box, b: Box) => a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3];

export function placeLabels(requests: readonly LabelRequest[], options: PlaceOptions = {}): PlacedLabel[] {
  const gap = options.gap ?? 4;
  const obstacles = options.obstacles ?? [];
  const order = [...requests].sort((a, b) => b.priority - a.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const placed: PlacedLabel[] = [];
  for (const req of order) {
    for (const side of SIDES) {
      const label = candidate(req, side, gap);
      if (options.bounds && !inside(label.box, options.bounds)) continue;
      if (obstacles.some((o) => overlaps(label.box, o))) continue;
      if (placed.some((p) => overlaps(label.box, p.box))) continue;
      placed.push(label);
      break;
    }
  }
  return placed;
}

// ---- a small screen ------------------------------------------------------------
// The whole map's labels are placed when the site is built, for each step of
// its zoom (view-whole-map.ts), and never overlap one another there. Two things
// can still go wrong on a phone: a label near the edge runs off the screen, and
// choosing a busy page shows the names of all its neighbours whatever their
// step. The page measures the labels it is about to show and keeps only those
// this says it may, by the same rule as placeLabels above: most important
// first, inside the bounds, clear of what is already kept and of anything to
// avoid. Zooming in spreads the marks, so more labels pass.

export interface CullItem {
  id: string;
  /** The label's box on screen. */
  box: Box;
  /** Higher is kept first; ties go to the id that sorts first. */
  priority: number;
}

export interface CullOptions {
  /** The part of the screen a label must stay inside. */
  bounds: Box;
  /** Boxes no label may cover, such as the controls lying over the map. */
  avoid?: readonly Box[];
  /** The most labels to keep. */
  max?: number;
}

/** The ids of the labels to show, in the order they were kept. */
export function cullLabels(items: readonly CullItem[], options: CullOptions): Set<string> {
  const order = [...items].sort((a, b) => b.priority - a.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const avoid = options.avoid ?? [];
  const max = options.max ?? Infinity;
  const kept: CullItem[] = [];
  for (const item of order) {
    if (kept.length >= max) break;
    if (!inside(item.box, options.bounds)) continue;
    if (avoid.some((o) => overlaps(item.box, o))) continue;
    if (kept.some((k) => overlaps(item.box, k.box))) continue;
    kept.push(item);
  }
  return new Set(kept.map((k) => k.id));
}

/** How far from a mark a tap still means it, in screen points: a target a finger's width across. */
export const TAP_RADIUS = 22;

/** The id of the point nearest to a tap, if one is within reach. Ties go to the id that sorts first. */
export function nearestWithin(points: readonly { id: string; x: number; y: number }[], x: number, y: number, radius = TAP_RADIUS): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const p of points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d > radius) continue;
    if (d < bestD || (d === bestD && best !== null && p.id < best)) {
      best = p.id;
      bestD = d;
    }
  }
  return best;
}
