import type { IncomingMessage, ServerResponse } from 'node:http';
import { readEnv } from '../src/server/env.js';
import { handle } from '../src/server/router.js';

/**
 * The single Vercel function. Every /api/* request lands here and is dispatched
 * by src/server/router.ts, which is plain TypeScript with no framework — so the
 * same code runs under Vercel, under the Vite dev server, and in the unit tests.
 */
async function readBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body !== undefined) return req.body;
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk as Buffer));
  if (!chunks.length) return undefined;
  const text = Buffer.concat(chunks).toString('utf8');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse): Promise<void> {
  const url = new URL(req.url || '/', 'http://localhost');
  const forwarded = req.headers['x-forwarded-for'];
  const ip = Array.isArray(forwarded) ? forwarded[0] : (forwarded || '').split(',')[0].trim();

  const result = await handle(
    {
      method: (req.method || 'GET').toUpperCase(),
      path: url.pathname,
      query: Object.fromEntries(url.searchParams.entries()),
      body: req.method === 'POST' ? await readBody(req) : undefined,
      headers: req.headers as Record<string, string | undefined>,
      ip,
    },
    readEnv()
  );

  res.statusCode = result.status;
  for (const [key, value] of Object.entries(result.headers || {})) res.setHeader(key, value);
  res.end(result.body === null ? '' : JSON.stringify(result.body));
}
