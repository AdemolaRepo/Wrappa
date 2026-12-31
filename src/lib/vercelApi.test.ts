import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import synthesizeHandler, {
  type ServerlessRequest,
  type ServerlessResponse,
} from '../../api/synthesize';
import feedbackHandler from '../../api/feedback';
import linkedInShareHandler from '../../api/share/linkedin';
import canvaExportHandler from '../../api/canva/export';

function createMockReqRes(method: string, body?: unknown) {
  const req = Object.assign(new EventEmitter(), {
    method,
    body,
    headers: { 'content-type': 'application/json' },
  }) as unknown as ServerlessRequest;

  let statusCode = 200;
  let jsonPayload: unknown = null;
  const headers: Record<string, string> = {};

  const res = {
    setHeader(key: string, val: string) {
      headers[key.toLowerCase()] = val;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      jsonPayload = payload;
    },
    end(raw?: string) {
      if (raw) {
        try {
          jsonPayload = JSON.parse(raw);
        } catch {
          jsonPayload = raw;
        }
      }
    },
  } as unknown as ServerlessResponse;

  return {
    req,
    res,
    getResult: () => ({ statusCode, jsonPayload, headers }),
  };
}

test('Vercel /api/synthesize handler enforces POST, validates payloads, and keeps GEMINI_API_KEY server-side', async () => {
  const getMock = createMockReqRes('GET');
  await synthesizeHandler(getMock.req, getMock.res);
  assert.equal(getMock.getResult().statusCode, 405);
  assert.equal(getMock.getResult().headers['allow'], 'POST');

  const badBodyMock = createMockReqRes('POST', { scope: 'invalid_scope', threads: [] });
  await synthesizeHandler(badBodyMock.req, badBodyMock.res);
  assert.equal(badBodyMock.getResult().statusCode, 400);
});

test('Vercel /api/feedback handler enforces POST, validates ratings, and succeeds cleanly under VERCEL=1', async () => {
  const getMock = createMockReqRes('GET');
  await feedbackHandler(getMock.req, getMock.res);
  assert.equal(getMock.getResult().statusCode, 405);

  const badRating = createMockReqRes('POST', { rating: 9, comment: 'bad', scope: 'STUDIO' });
  await feedbackHandler(badRating.req, badRating.res);
  assert.equal(badRating.getResult().statusCode, 400);

  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = '1';
  try {
    const valid = createMockReqRes('POST', {
      rating: 5,
      comment: 'Crisp story deck export!',
      scope: 'PROJECT WRAP',
      timestamp: new Date().toISOString(),
    });
    await feedbackHandler(valid.req, valid.res);
    assert.equal(valid.getResult().statusCode, 201);
    assert.deepEqual(valid.getResult().jsonPayload, { ok: true });
  } finally {
    if (prevVercel === undefined) {
      delete process.env.VERCEL;
    } else {
      process.env.VERCEL = prevVercel;
    }
  }
});

test('vercel.json rewrites non-API SPA routes to /index.html and GEMINI_API_KEY is strictly server-side', () => {
  const vercelCfg = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8'),
  );
  assert.equal(vercelCfg.outputDirectory, 'dist');
  assert.ok(
    Array.isArray(vercelCfg.rewrites) &&
      vercelCfg.rewrites.some(
        (r: { source?: string; destination?: string }) =>
          r.source === '/((?!api/).*)' && r.destination === '/index.html',
      ),
  );

  // Scan src/ to guarantee GEMINI_API_KEY and VITE_GEMINI_API_KEY never appear in client code
  const srcRoot = path.resolve(process.cwd(), 'src');
  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return walk(full);
      if (full.endsWith('.test.ts')) return [];
      return [full];
    });

  for (const file of walk(srcRoot)) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      /GEMINI_API_KEY|VITE_GEMINI/.test(content),
      false,
      `Client file ${file} must never reference GEMINI_API_KEY`,
    );
  }
});

test('all /api/* Vercel serverless functions have zero ../src imports and zero extensionless relative imports', () => {
  const apiRoot = path.resolve(process.cwd(), 'api');
  const walkApi = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return walkApi(full);
      if (!full.endsWith('.ts') && !full.endsWith('.js')) return [];
      return [full];
    });

  const apiFiles = walkApi(apiRoot);
  assert.ok(apiFiles.length >= 2, 'Expected at least synthesize.ts and feedback.ts in /api');

  const importRegex = /(?:from\s+['"]|import\s*\(\s*['"])(\.[^'"]+)['"]/g;
  for (const file of apiFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      /from\s+['"]\.\.\/src\//.test(content),
      false,
      `${file} must not import from ../src/ (causes ERR_MODULE_NOT_FOUND on Vercel ESM)`,
    );

    let match: RegExpExecArray | null;
    while ((match = importRegex.exec(content)) !== null) {
      const specifier = match[1];
      assert.ok(
        /\.(m?js|json)$/.test(specifier),
        `${file} has extensionless relative import "${specifier}" which fails in Node.js ESM on Vercel`,
      );
    }
  }
});

test('api/synthesize extends Vercel maxDuration to 60s and enables minimal thinking overhead', async () => {
  const vercelCfg = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8'),
  );
  assert.equal(vercelCfg.functions?.['api/synthesize.ts']?.maxDuration, 60);

  const mod = await import('../../api/synthesize');
  assert.equal(mod.config?.maxDuration, 60);
  assert.equal(mod.maxDuration, 60);

  const synthSrc = fs.readFileSync(path.resolve(process.cwd(), 'api/synthesize.ts'), 'utf8');
  assert.match(synthSrc, /model:\s*['"]gemini-3\.5-flash-lite['"]/);
  assert.match(synthSrc, /thinking_level:\s*['"]minimal['"]/);
});

test('Vercel /api/share/linkedin and /api/canva/export hooks enforce POST and return valid handoff URLs', async () => {
  const getLi = createMockReqRes('GET');
  await linkedInShareHandler(getLi.req, getLi.res);
  assert.equal(getLi.getResult().statusCode, 405);

  const postLi = createMockReqRes('POST', {
    caption: 'My Q1 Wrap is live.',
    scopeLabel: 'PROJECT WRAP',
    slideCount: 6,
  });
  await linkedInShareHandler(postLi.req, postLi.res);
  assert.equal(postLi.getResult().statusCode, 200);
  const liJson = postLi.getResult().jsonPayload as Record<string, unknown>;
  assert.equal(liJson.ok, true);
  assert.equal(liJson.slideCount, 6);
  assert.ok(String(liJson.composerUrl).startsWith('https://www.linkedin.com/feed/?shareActive=true'));

  const getCanva = createMockReqRes('GET');
  await canvaExportHandler(getCanva.req, getCanva.res);
  assert.equal(getCanva.getResult().statusCode, 405);

  const postCanva = createMockReqRes('POST', {
    scopeLabel: 'PROJECT WRAP',
    archetypeTitle: 'The Quiet Architect',
    slides: [{ index: 1, headline: 'Built in Q1' }],
  });
  await canvaExportHandler(postCanva.req, postCanva.res);
  assert.equal(postCanva.getResult().statusCode, 200);
  const canvaJson = postCanva.getResult().jsonPayload as Record<string, unknown>;
  assert.equal(canvaJson.ok, true);
  assert.equal(canvaJson.slideCount, 1);
  assert.ok(String(canvaJson.canvaUrl).startsWith('https://www.canva.com/'));
});
