// How the panel's server answers (serve.ts): a status with a sentence, JSON, a body read up to its limit, and a file of
// the built panel.

import { existsSync, readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, resolve, sep, join } from 'node:path';
import { PANEL_HEADERS } from './policies.ts';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.map': 'application/json', '.svg': 'image/svg+xml' };
const MOST_BODY = 1 << 20;

/** An answer that is no success: its status, and the sentence the one who asked reads. */
export class Answer extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function send(response: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(text);
}

/** A body as it was sent, up to `most` bytes; a sentence saying the limit beyond it (`over`, or a file's). */
export async function raw(request: IncomingMessage, most: number, over = `That file is more than ${Math.round(most / 1024 / 1024)} MB, the most one may be (max_file_mb in the data folder's settings.toml).`): Promise<Buffer> {
  let size = 0;
  const parts: Buffer[] = [];
  for await (const part of request) {
    size += (part as Buffer).length;
    if (size > most) throw new Answer(413, over);
    parts.push(part as Buffer);
  }
  return Buffer.concat(parts);
}

export async function json(request: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0;
  const parts: Buffer[] = [];
  for await (const part of request) {
    size += (part as Buffer).length;
    if (size > MOST_BODY) throw new Answer(413, 'That is more than a megabyte; send less.');
    parts.push(part as Buffer);
  }
  if (!size) return {};
  try {
    const value = JSON.parse(Buffer.concat(parts).toString('utf8')) as unknown;
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch {
    // said below
  }
  throw new Answer(400, 'The body is not a JSON object.');
}

export function file(response: ServerResponse, dist: string, path: string): void {
  const name = path === '/' ? 'index.html' : decodeURIComponent(path.slice(1));
  const full = resolve(dist, name);
  if (!full.startsWith(resolve(dist) + sep) || !existsSync(full)) {
    if (!existsSync(join(dist, 'index.html'))) throw new Answer(404, `The panel is not built: run ./build, or start the server without --no-build.`);
    throw new Answer(404, `There is nothing at ${path}.`);
  }
  response.writeHead(200, { ...PANEL_HEADERS, 'content-type': TYPES[extname(full)] ?? 'application/octet-stream' });
  response.end(readFileSync(full));
}
