// The bindings this Worker uses, typed narrowly so the Worker code builds
// without the full Workers type library (which clashes with the DOM types
// the rest of the site uses).

/** Cloudflare's rate-limiting binding. */
export interface RateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** The part of a Durable Object namespace the Worker uses. */
export interface CounterNamespace {
  idFromName(name: string): unknown;
  get(id: never): { fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> };
}

/** The static assets binding. */
export interface Assets {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface Env {
  /** "true" turns the connector at /mcp on (wrangler var). Anything else, or none, and /mcp answers 404. */
  MCP_ENABLED?: string;
  /** Coarse per-address rate limit for /mcp (approximate). */
  MCP_RATE_LIMIT: RateLimit;
  /** Strict per-address limiter for /mcp (worker/mcp-limiter.ts). */
  MCP_LIMITER?: CounterNamespace;
  /** Requests per address (IPv6 by /64) per minute for /mcp (wrangler var). */
  MCP_ADDRESS_LIMIT?: string;
  ASSETS: Assets;
}
