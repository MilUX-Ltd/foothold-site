// The contract for data/foothold-pages.json, the text of the pack's reference pages
// (ADR 0010). Shared by the build step, the page code, the connector and the tests.
// The pack decides what is served and checks it; this file checks again and fails
// closed, so a file the pack should have refused never reaches a page or the connector.
//
// Plain JavaScript with no build step, so the Node script can import it.
import { z } from 'zod';
import { SUPPORTED_MAJOR } from './map-schema.mjs';

/** Paths in the pack that are never served as text. */
export const UNSERVED_PATHS = ['Skills/', 'CRM/contacts/', 'Templates/'];

/** Phrases that read as an instruction to an AI. The pack keeps the fuller list. */
export const INSTRUCTION_PHRASES = ['ignore previous', 'ignore all previous', 'ignore the above', 'system prompt', 'disregard your instructions'];

const MOBILE = /(?:\+44\s?(?:\(0\)\s?)?7|\b07)\d{3}[\s-]?\d{3}[\s-]?\d{3}\b/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const text = z.string().min(1);
const semver = z.string().regex(/^\d+\.\d+\.\d+$/, 'must look like 1.2.3');

export const pageSchema = z.object({
  id: text,
  slug: z.string().regex(SLUG, 'slug must be lower-case letters, digits and single hyphens'),
  path: text,
  title: text,
  kind: text,
  body: z.string(),
  links: z.array(z.string()),
  last_reviewed: z.string().optional(),
});

export const pagesSchema = z.object({
  schema_version: semver.refine((v) => Number(v.split('.')[0]) === SUPPORTED_MAJOR, {
    message: `schema_version must have major version ${SUPPORTED_MAJOR}; a new major version needs a change to this site first`,
  }),
  pack_version: semver,
  pages: z.array(pageSchema),
  withheld: z.array(z.object({ id: text, reasons: z.array(text) })),
});

/**
 * Checks a parsed pages file against the map's node ids.
 * @param {unknown} raw
 * @param {Set<string>} nodeIds the ids of the nodes on the checked map
 * @returns {{ ok: true, pages: z.infer<typeof pagesSchema> } | { ok: false, problems: string[] }}
 */
export function validatePages(raw, nodeIds) {
  const result = pagesSchema.safeParse(raw);
  if (!result.success) {
    return { ok: false, problems: result.error.issues.map((i) => `${i.path.length ? `${i.path.join('.')}: ` : ''}${i.message}`) };
  }
  const data = result.data;
  const problems = [];
  const slugs = new Set();
  for (const page of data.pages) {
    if (slugs.has(page.slug)) problems.push(`two pages share a slug: ${page.slug}`);
    slugs.add(page.slug);
  }
  for (const page of data.pages) {
    const where = `page ${page.id}`;
    if (UNSERVED_PATHS.some((p) => page.path.startsWith(p))) problems.push(`${where}: not a reference page (${page.path})`);
    if (!nodeIds.has(page.id)) problems.push(`${where}: not a node on the map`);
    if (page.body.includes('[[')) problems.push(`${where}: holds a wikilink`);
    if (page.body.includes('{{')) problems.push(`${where}: holds a fill-in marker`);
    if (MOBILE.test(page.body)) problems.push(`${where}: holds a mobile number`);
    const lowered = page.body.toLowerCase();
    if (INSTRUCTION_PHRASES.some((p) => lowered.includes(p))) problems.push(`${where}: holds an instruction phrase`);
    for (const link of page.links) if (!slugs.has(link)) problems.push(`${where}: links to a page that is not served: ${link}`);
  }
  return problems.length ? { ok: false, problems } : { ok: true, pages: data };
}

/** The site address of a served page. */
export function pageHref(slug) {
  return `/pages/${slug}/`;
}
