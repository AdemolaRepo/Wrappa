import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';
import {
  QUIETWRAPPED_JSON_SCHEMA,
  normalizeRecapResponse,
  validateSynthesisRequest,
} from '../src/lib/synthesisSchema';
import type { SynthesisRequestPayload } from '../src/types/quietwrapped';

export interface ServerlessRequest extends IncomingMessage {
  body?: unknown;
}

export interface ServerlessResponse extends ServerResponse {
  status?: (code: number) => ServerlessResponse;
  json?: (payload: unknown) => void;
}

const MAX_BODY_BYTES = 512 * 1024; // 512 KB hard cap

const SYSTEM_INSTRUCTION = `You are the editorial director of WRAPPA — a universal journey-to-wrap editorial studio for PMs, designers, researchers, students, and builders who turn real behind-the-scenes work into sharp, shareable proof of work.

Your task is to synthesize a condensed summary of a person's uploaded journey artifacts — which may include any mix of docs & notes (PRDs, sprint logs, thesis drafts, Notion/Obsidian exports), design & media artifacts (screenshots, Figma handoffs, screen recordings), and/or chats & threads (ChatGPT, Claude, Gemini, WhatsApp, Slack) — into a sharp, dignified, publication-grade 6-card story wrap and a ready-to-publish post.

EDITORIAL RULES:
1. Voice & Artifact Grounding: Confident, restrained, observant, editorial-modern. Zero hype, zero corporate buzzwords, zero cringe, zero emojis, zero hashtags. Ground every milestone, theme, and turning point directly in the uploaded artifacts provided — reference docs, PRDs, Figma/design iterations, screenshots, research notes, team threads, or AI chats ONLY when evidenced in the input. Never assume the user only uploaded AI chats.
2. Scope Adaptation:
   - PROJECT WRAP: Frame the arc as a product/project journey (vision -> execution volume -> core design/engineering challenge -> key launch breakthrough -> iteration maturity -> shipped proof of work).
   - YEAR IN REVIEW: Frame the arc as a full-year synthesis of compounding behind-the-scenes craft and momentum across months.
   - RESEARCH / SCHOOL JOURNEY: Frame the arc as an intellectual/academic journey (inquiry thesis -> research volume -> core methodology/literature focus -> key discovery or supervisor turning point -> evolution of rigor -> defense/completion proof of work).
3. Output Format Framing: Adapt phrasing rhythm lightly to suit the requested output format (slides/deck, punchy social cards, cohesive vertical infographic summary, or kinetic video storyboard beats) while strictly keeping the 6-card JSON structure.
4. Exact 6-Card Arc (strictly cycling polarity dark -> light -> accent -> dark -> light -> accent):
   - slide_1 (type: "cover", polarity: "dark", index_label: "01 / 06"): Archetype or journey title & tone-setting thesis.
   - slide_2 (type: "stat", polarity: "light", index_label: "02 / 06"): Scale of work & output. Include a crisp highlight_stat (e.g. "214 HRS" or "48 ARTIFACTS").
   - slide_3 (type: "theme", polarity: "accent", index_label: "03 / 06"): The dominant focus, methodology, or core pillar across the uploaded artifacts.
   - slide_4 (type: "breakthrough", polarity: "dark", index_label: "04 / 06"): The sharpest turning point, milestone, or hard-won insight evidenced in the material.
   - slide_5 (type: "evolution", polarity: "light", index_label: "05 / 06"): How their thinking, specs, research, or craft evolved from early work to later milestones.
   - slide_6 (type: "signoff", polarity: "accent", index_label: "06 / 06"): Memorable closing proof-of-work statement.
5. Strict Length Discipline:
   - eyebrow: 2-4 uppercase words (e.g. "ARCHETYPE", "PROJECT VOLUME", "RESEARCH FOCUS", "PROOF OF WORK").
   - headline: Punchy 2-6 words. High impact.
   - highlight_stat: Optional short numeral/metric (only on stat or high-impact cards, max 12 chars).
   - body: Concise 1-2 sentences, strictly 28 words maximum.
   - footer_note: Optional short archival detail (max 45 chars, e.g. "PEAK VELOCITY: OCTOBER 2026").
6. Standout Post:
   - 3-4 short, sharp paragraphs suitable for LinkedIn, X, or a portfolio update.
   - Celebrates real proof of work behind the scenes without humblebragging.
   - Strictly ZERO hashtags and ZERO emojis.
7. Preserve the exact numeric metrics provided in the input payload.
8. Personal Voice & Role Grounding: When the user provides optional mini-interview notes (their exact role, proudest moment, or collaborators/mentors/links), anchor the archetype, breakthrough slide, and standout_post authentically in their stated role and proudest milestone, and credit named collaborators or mentors naturally where appropriate.
9. Output Language Discipline: Always write every human-readable field (profile.archetype_title, profile.archetype_tagline, profile.scope_label, every slide eyebrow, headline, body, footer_note, and standout_post) strictly in the requested OUTPUT LANGUAGE using crisp, idiomatic, publication-grade phrasing — never robotic literal translations. Keep JSON keys, slide types, polarities, and numeric metrics exact.`;

const LANGUAGE_DIRECTIVES: Record<'en' | 'fr' | 'es', string> = {
  en: 'English — sharp, understated modern editorial English.',
  fr: 'French (Français) — sharp, minimal, idiomatic editorial French (no anglicisms unless standard in tech/design, no stiff literal translations).',
  es: 'Spanish (Español) — sharp, minimal, natural editorial Spanish (punchy, clean phrasing, never robotic literal translations).',
};

export function buildSystemInstruction(language: 'en' | 'fr' | 'es' = 'en'): string {
  const directive = LANGUAGE_DIRECTIVES[language] ?? LANGUAGE_DIRECTIVES.en;
  return `${SYSTEM_INSTRUCTION}\n\nMANDATORY OUTPUT LANGUAGE: ${directive} Generate ALL wrap slide titles, eyebrows, narratives, takeaways, archetype profile fields, and the standout_post exclusively in ${directive}`;
}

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
        return { ok: false, statusCode: 413, error: 'Request payload exceeds 512 KB limit.' };
      }
      try {
        return { ok: true, body: JSON.parse(req.body) };
      } catch {
        return { ok: false, statusCode: 400, error: 'Invalid JSON request body.' };
      }
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.byteLength > MAX_BODY_BYTES) {
        return { ok: false, statusCode: 413, error: 'Request payload exceeds 512 KB limit.' };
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
        resolve({ ok: false, statusCode: 413, error: 'Request payload exceeds 512 KB limit.' });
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

function buildUserPrompt(payload: SynthesisRequestPayload): string {
  const scopeText =
    payload.scope === 'project'
      ? `PROJECT WRAP — Focus specifically on: "${payload.projectQuery}"`
      : payload.scope === 'research'
        ? `RESEARCH / SCHOOL JOURNEY${payload.projectQuery ? ` — Focus topic: "${payload.projectQuery}"` : ' — Synthesize the full academic, thesis, or research arc.'}`
        : 'YEAR IN REVIEW — Synthesize the full arc of work across the provided timeframe.';

  const formatLabel = (payload.outputFormat ?? 'slides').replace('_', ' ').toUpperCase();
  const categoriesLabel =
    payload.artifactCategories && payload.artifactCategories.length > 0
      ? payload.artifactCategories.map((c) => c.replace('_', ' ').toUpperCase()).join(' + ')
      : payload.sources.map((s) => s.toUpperCase()).join(' + ');

  const rawContext = payload.contextUrl ?? payload.linkedinUrl;
  const contextNote = rawContext
    ? `Optional public context link (do not fetch, use handle/domain lightly if relevant): ${rawContext}`
    : 'No external context link provided.';

  const ic = payload.interviewContext;
  const interviewLines: string[] = [];
  if (ic?.role) interviewLines.push(`- Exact Role: ${ic.role}`);
  if (ic?.proudestMoment)
    interviewLines.push(`- Most Proud Of Shipping / Learning: ${ic.proudestMoment}`);
  if (ic?.highlights)
    interviewLines.push(`- Collaborators, Mentors, or Links to Highlight: ${ic.highlights}`);
  const interviewBlock =
    interviewLines.length > 0
      ? `USER MINI-INTERVIEW CONTEXT (reflect authentically in slides & standout_post):\n${interviewLines.join('\n')}`
      : 'USER MINI-INTERVIEW CONTEXT: None provided.';

  const targetLang = payload.language ?? 'en';
  const langLabel =
    targetLang === 'fr'
      ? 'French (Français)'
      : targetLang === 'es'
        ? 'Spanish (Español)'
        : 'English';

  return [
    `OUTPUT LANGUAGE: ${langLabel} (${targetLang.toUpperCase()})`,
    `WRAP SCOPE: ${scopeText}`,
    `PREFERRED OUTPUT FORMAT: ${formatLabel}`,
    `ARTIFACT CATEGORIES UPLOADED: ${categoriesLabel}`,
    `ARTIFACT SOURCES: ${payload.sources.map((s) => s.toUpperCase()).join(' + ')}`,
    contextNote,
    interviewBlock,
    `VERIFIED METRICS: ${JSON.stringify(payload.metrics)}`,
    `MONTHLY ACTIVITY: ${JSON.stringify(payload.monthly_distribution)}`,
    `CONDENSED ARTIFACT & SESSION SUMMARIES (ranked by depth & relevance):`,
    JSON.stringify(payload.threads),
  ].join('\n\n');
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function callGeminiSynthesis(payload: SynthesisRequestPayload) {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add your key in server environment variables, or explore the Studio with Try Demo Data.',
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: buildUserPrompt(payload),
        system_instruction: buildSystemInstruction(payload.language ?? 'en'),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: QUIETWRAPPED_JSON_SCHEMA as unknown as Record<string, unknown>,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error('Gemini returned an empty response.');
      }

      const parsed = JSON.parse(rawText);
      const scopeFallback =
        payload.scope === 'project' && payload.projectQuery
          ? `PROJECT WRAP: ${payload.projectQuery.toUpperCase()}`
          : payload.scope === 'research'
            ? payload.projectQuery
              ? `RESEARCH: ${payload.projectQuery.toUpperCase()}`
              : 'RESEARCH JOURNEY'
            : `${new Date().getUTCFullYear()} YEAR IN REVIEW`;

      return normalizeRecapResponse(parsed, payload.metrics, scopeFallback);
    } catch (error: unknown) {
      lastError = error;
      const status =
        typeof (error as { status?: number })?.status === 'number'
          ? (error as { status: number }).status
          : 0;
      const isRetryable = status === 429 || status >= 500 || status === 0;
      if (attempt < maxAttempts && isRetryable) {
        await sleep(500 * Math.pow(2, attempt - 1));
        continue;
      }
      break;
    }
  }

  throw lastError;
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

  const validated = validateSynthesisRequest(bodyResult.body);
  if (!validated.ok) {
    sendJson(res, 400, { error: validated.error });
    return;
  }

  try {
    const recap = await callGeminiSynthesis(validated.data);
    sendJson(res, 200, recap);
  } catch (error: unknown) {
    const errObj = error as { statusCode?: number; status?: number; message?: string };
    const statusCode =
      typeof errObj.statusCode === 'number'
        ? errObj.statusCode
        : typeof errObj.status === 'number' && errObj.status >= 400 && errObj.status < 600
          ? errObj.status
          : 502;

    let clientMessage = 'Synthesis failed. Please retry in a moment.';
    if (statusCode === 503 && errObj.message) {
      clientMessage = errObj.message;
    } else if (statusCode === 401 || statusCode === 403 || statusCode === 400) {
      clientMessage =
        'Gemini API authentication failed. Check your server GEMINI_API_KEY configuration.';
    } else if (statusCode === 429) {
      clientMessage =
        'Gemini API quota limit reached. Wait a moment and retry, or check your key tier.';
    } else if (errObj.message) {
      clientMessage = errObj.message;
    }

    console.error('[WRAPPA /api/synthesize] error:', errObj.message ?? 'Unknown error');
    sendJson(res, statusCode, { error: clientMessage });
  }
}
