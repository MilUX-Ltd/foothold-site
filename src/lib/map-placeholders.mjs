// The pack's map file carries one entry that stands for the reader's own
// company, written with the pack's fill-in markers ({{pack_org}} and so on).
// The site shows the map before anyone has filled the pack in, so the marker
// for the company name becomes "Your company", and any other value that is
// still a marker is left out.
const NAME = /\{\{pack_org\}\}/g;
const MARKER = /\{\{[^}]*\}\}/;
export const OWN_COMPANY = 'Your company';

export function fillPlaceholders(value) {
  if (typeof value === 'string') return value.replace(NAME, OWN_COMPANY);
  if (Array.isArray(value)) return value.map(fillPlaceholders);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, inner] of Object.entries(value)) {
      const filled = fillPlaceholders(inner);
      if (typeof filled === 'string' && MARKER.test(filled)) continue;
      out[key] = filled;
    }
    return out;
  }
  return value;
}
