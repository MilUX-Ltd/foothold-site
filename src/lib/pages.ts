// The text of the pack's reference pages (ADR 0010), as the site reads it. Only loadPages
// reads a file, and it checks what it reads. The Markdown is parsed to a tree and drawn by
// MarkdownNode.astro, which escapes every piece of text; pack text is never set as HTML.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { z } from 'zod';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { gfm } from 'micromark-extension-gfm';
import type { Root } from 'mdast';
import { pageHref, pagesSchema, validatePages } from './pages-schema.mjs';
import type { FootholdMap } from './map';

export type PagesFile = z.infer<typeof pagesSchema>;
export type ReferencePage = PagesFile['pages'][number];

/** Where fetch-data.mjs leaves the checked pages file. */
export const DEFAULT_PAGES_FILE = '.foothold/foothold-pages.json';

/** Reads and checks the pages file against the map. Throws, with the problems, if it is not fit to show. */
export function loadPages(map: FootholdMap, file: string = resolve(process.cwd(), DEFAULT_PAGES_FILE)): PagesFile {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new Error(`Could not read the pages file at ${file}. Run "npm run data" first.`);
  }
  const result = validatePages(raw, new Set(map.nodes.map((n) => n.id)));
  if (!result.ok) throw new Error(`The pages file at ${file} does not meet the contract: ${result.problems.slice(0, 5).join('; ')}`);
  return result.pages;
}

/** How many reference pages can be read: the one count the home, Pages and Connect pages all use. */
export function referencePageCount(pages: PagesFile): number {
  return pages.pages.length;
}

/** Each served page's site address, by node id. */
export function pageAddresses(pages: PagesFile): Map<string, string> {
  return new Map(pages.pages.map((p) => [p.id, pageHref(p.slug)]));
}

/** Parses a page body into a Markdown tree, with tables, strikethrough and bare links. */
export function parseBody(body: string): Root {
  return fromMarkdown(body, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });
}

export type LinkTarget = { kind: 'page'; href: string } | { kind: 'external'; href: string } | { kind: 'text' };

/**
 * What a link in pack text may become. `page:<slug>` goes to a served page, http, https and
 * mailto addresses stay links that leave the site, and anything else is shown as text.
 */
export function linkTarget(url: string, slugs: Set<string>): LinkTarget {
  if (url.startsWith('page:')) {
    const slug = url.slice('page:'.length);
    return slugs.has(slug) ? { kind: 'page', href: pageHref(slug) } : { kind: 'text' };
  }
  if (/^https?:\/\//i.test(url) || /^mailto:[^\s]+$/i.test(url)) return { kind: 'external', href: url };
  return { kind: 'text' };
}

export interface PageGroup {
  kind: string;
  /** Every page of the kind, in title order, each saying whether the pack marks it ceased. */
  pages: (ReferencePage & { ceased: boolean })[];
  /** The pages that have not ceased: the number shown beside the kind. */
  count: number;
}

/**
 * The pages grouped by kind, in name order, for the list of every page. A page whose
 * id is in `ceased` stays in the list, marked, and is left out of its group's count.
 */
export function groupPages(pages: PagesFile, ceased: ReadonlySet<string> = new Set()): PageGroup[] {
  const groups = new Map<string, ReferencePage[]>();
  for (const page of pages.pages) {
    if (!groups.has(page.kind)) groups.set(page.kind, []);
    groups.get(page.kind)!.push(page);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'en-GB'))
    .map(([kind, list]) => {
      const sorted = list.sort((a, b) => a.title.localeCompare(b.title, 'en-GB')).map((p) => ({ ...p, ceased: ceased.has(p.id) }));
      return { kind, pages: sorted, count: sorted.filter((p) => !p.ceased).length };
    });
}
