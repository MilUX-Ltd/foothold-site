// The Foothold Worker, built around the data it serves. Pages are static assets
// served before this code runs; only /mcp reaches it (run_worker_first in
// wrangler.jsonc). The connector answers only while MCP_ENABLED is "true", so it
// can be switched off by configuration without touching the site.
import { handleMcp } from './mcp';
import type { Loaded } from './foothold';
import type { Env } from './types';

const NOT_FOUND = () =>
  new Response(JSON.stringify({ error: 'not-found' }), {
    status: 404,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });

export function createWorker(data: Loaded) {
  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      const { pathname } = new URL(request.url);
      if (pathname === '/mcp') return env.MCP_ENABLED === 'true' ? handleMcp(request, env, data) : NOT_FOUND();
      return env.ASSETS.fetch(request);
    },
  };
}
