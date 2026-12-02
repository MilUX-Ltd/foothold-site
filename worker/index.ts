// The Worker's entry. The map and the reference pages are bundled in at build
// time from the files the build step checked (.foothold/, written by
// scripts/fetch-data.mjs), so nothing is fetched while the connector runs.
// Run the build step before type checking or bundling this file.
import map from '../.foothold/foothold-map.json';
import pages from '../.foothold/foothold-pages.json';
import type { FootholdMap } from '../src/lib/map';
import { createWorker } from './app';
import { loadData, type PagesFile } from './foothold';

export { McpRateLimiter } from './mcp-limiter';

export default createWorker(loadData(map as FootholdMap, pages as PagesFile));
