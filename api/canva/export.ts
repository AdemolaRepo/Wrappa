import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ServerlessRequest extends IncomingMessage {
  body?: unknown;
}

export interface ServerlessResponse extends ServerResponse {
  status?: (code: number) => ServerlessResponse;
  json?: (payload: unknown) => void;
}

const MAX_BODY_BYTES = 64 * 1024;
const CANVA_CREATE_URL = 'https://www.canva.com/create/instagram-posts/';

function sendJson(res: ServerlessResponse, statusCode: number, payload: unknown): void {
  if (typeof res.status === 'function') {
    const next = res.status(statusCode);
    if (typeof next.json === 'function') {
      next.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function parseJsonBody(
  req: ServerlessRequest,
): Promise<{ ok: true; body: unknown } | { ok: false; statusCode: number; error: string }> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > MAX_BODY_BYTES) {
        return { ok: false, statusCode: 413, error: 'Canva export payload exceeds 64 KB limit.' };
      }
      try {
        return { ok: true, body: JSON.parse(req.body) };
      } catch {
        return { ok: false, statusCode: 400, error: 'Invalid JSON request body.' };
      }
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.byteLength > MAX_BODY_BYTES) {
        return { ok: false, statusCode: 413, error: 'Canva export payload exceeds 64 KB limit.' };
      }
      try {
        return { ok: true, body: JSON.parse(req.body.toString('utf8')) };
      } catch {
        return { ok: false, statusCode: 400, error: 'Invalid JSON request body.' };
      }
    }
    return { ok: true, body: req.body };
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        resolve({ ok: false, statusCode: 413, error: 'Canva export payload exceeds 64 KB limit.' });
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({ ok: true, body: {} });
        return;
      }
      try {
        resolve({ ok: true, body: JSON.parse(raw) });
      } catch {
        resolve({ ok: false, statusCode: 400, error: 'Invalid JSON request body.' });
      }
    });

    req.on('error', () => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, statusCode: 400, error: 'Failed to read request body.' });
    });
  });
}

/**
 * Placeholder serverless hook for Canva Connect API design handoff.
 * Ready to wire CANVA_CLIENT_ID / CANVA_CLIENT_SECRET OAuth autofill or asset upload.
 */
export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  const parsed = await parseJsonBody(req);
  if (!parsed.ok) {
    sendJson(res, parsed.statusCode, { error: parsed.error });
    return;
  }

  const raw = (parsed.body && typeof parsed.body === 'object' ? parsed.body : {}) as Record<
    string,
    unknown
  >;
  const slides = Array.isArray(raw.slides) ? raw.slides.slice(0, 8) : [];
  const hasCanvaConnect = Boolean(
    process.env.CANVA_CLIENT_ID?.trim() && process.env.CANVA_CLIENT_SECRET?.trim(),
  );

  sendJson(res, 200, {
    ok: true,
    connected: hasCanvaConnect,
    mode: hasCanvaConnect ? 'connect_ready' : 'studio_handoff',
    slideCount: slides.length || 6,
    canvaUrl: CANVA_CREATE_URL,
    message:
      'Canva Connect hook ready. Drop your exported PDF or PNGs straight into Canva to add custom animations, soundtracks, or video edits.',
  });
}
