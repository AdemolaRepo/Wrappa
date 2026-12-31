import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ServerlessRequest extends IncomingMessage {
  body?: unknown;
}

export interface ServerlessResponse extends ServerResponse {
  status?: (code: number) => ServerlessResponse;
  json?: (payload: unknown) => void;
}

export interface FeedbackEntry {
  rating: number;
  comment: string;
  scope: string;
  timestamp: string;
}

export function validateFeedbackRequest(
  body: unknown,
): { ok: true; data: FeedbackEntry } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Feedback payload must be a JSON object.' };
  }

  const raw = body as Record<string, unknown>;
  const ratingNum = Number(raw.rating);
  if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
    return { ok: false, error: 'Rating must be an integer between 1 and 5.' };
  }

  const comment = typeof raw.comment === 'string' ? raw.comment.trim().slice(0, 1000) : '';
  const scope =
    typeof raw.scope === 'string' && raw.scope.trim() ? raw.scope.trim().slice(0, 120) : 'UNKNOWN';

  let timestamp = new Date().toISOString();
  if (typeof raw.timestamp === 'string' && raw.timestamp.trim()) {
    const parsed = new Date(raw.timestamp.trim());
    if (!Number.isNaN(parsed.getTime())) {
      timestamp = parsed.toISOString();
    }
  }

  return {
    ok: true,
    data: {
      rating: ratingNum,
      comment,
      scope,
      timestamp,
    },
  };
}

const MAX_BODY_BYTES = 32 * 1024; // 32 KB hard cap for feedback payloads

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
        return { ok: false, statusCode: 413, error: 'Feedback payload is too large.' };
      }
      try {
        return { ok: true, body: JSON.parse(req.body) };
      } catch {
        return { ok: false, statusCode: 400, error: 'Invalid JSON request body.' };
      }
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.byteLength > MAX_BODY_BYTES) {
        return { ok: false, statusCode: 413, error: 'Feedback payload is too large.' };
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
        resolve({ ok: false, statusCode: 413, error: 'Feedback payload is too large.' });
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({ ok: false, statusCode: 400, error: 'Request body is required.' });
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

function tryPersistLocalFeedback(entry: FeedbackEntry): void {
  // Vercel serverless functions run on a read-only deployment filesystem; only write local JSON outside Vercel
  if (process.env.VERCEL) return;

  try {
    const dataDir = path.resolve(process.cwd(), 'data');
    const feedbackFile = path.resolve(dataDir, 'feedback.json');
    if (!feedbackFile.startsWith(dataDir + path.sep)) return;

    fs.mkdirSync(dataDir, { recursive: true });
    let existing: unknown[] = [];
    if (fs.existsSync(feedbackFile)) {
      const rawContent = fs.readFileSync(feedbackFile, 'utf8');
      const parsed = JSON.parse(rawContent);
      if (Array.isArray(parsed)) {
        existing = parsed;
      }
    }
    existing.push(entry);
    const tmpFile = path.resolve(dataDir, `feedback.json.tmp.${process.pid}`);
    fs.writeFileSync(tmpFile, JSON.stringify(existing, null, 2) + '\n', 'utf8');
    fs.renameSync(tmpFile, feedbackFile);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Unable to write local feedback log.';
    console.warn('[WRAPPA /api/feedback] local file skipped:', message);
  }
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  const bodyResult = await parseJsonBody(req);
  if (!bodyResult.ok) {
    sendJson(res, bodyResult.statusCode, { error: bodyResult.error });
    return;
  }

  const validated = validateFeedbackRequest(bodyResult.body);
  if (!validated.ok) {
    sendJson(res, 400, { error: validated.error });
    return;
  }

  const entry = validated.data;
  tryPersistLocalFeedback(entry);

  console.info(
    `[WRAPPA /api/feedback] rating=${entry.rating}/5 scope="${entry.scope}" hasComment=${entry.comment.length > 0}`,
  );
  sendJson(res, 201, { ok: true });
}
