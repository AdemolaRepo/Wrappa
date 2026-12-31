import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';

export const config = {
  maxDuration: 60,
};

export const maxDuration = 60;

export interface ServerlessRequest extends IncomingMessage {
  body?: unknown;
}

export interface ServerlessResponse extends ServerResponse {
  status?: (code: number) => ServerlessResponse;
  json?: (payload: unknown) => void;
}

type AppLanguage = 'en' | 'fr' | 'es';
type ArtifactCategory = 'ai_chats' | 'docs_notes' | 'design_media';
type ArtifactSourceId = 'chatgpt' | 'claude' | 'gemini' | 'whatsapp' | 'slack' | 'docs' | 'media';
type OutputFormat = 'slides' | 'social_cards' | 'infographic' | 'video_storyboard';
type RecapScope = 'project' | 'full_year' | 'research';
type SlidePolarity = 'dark' | 'light' | 'accent';
type SlideType = 'cover' | 'stat' | 'theme' | 'breakthrough' | 'evolution' | 'signoff';

interface QuietWrappedSlide {
  id: string;
  type: SlideType;
  polarity: SlidePolarity;
  index_label: string;
  eyebrow: string;
  headline: string;
  highlight_stat?: string;
  body: string;
  footer_note?: string;
}

interface QuietWrappedRecap {
  profile: {
    archetype_title: string;
    archetype_tagline: string;
    scope_label: string;
  };
  metrics: {
    total_threads: number;
    active_months: number;
    est_deep_work_hours: number;
    peak_month: string;
  };
  slides: QuietWrappedSlide[];
  standout_post: string;
}

interface SynthesisRequestPayload {
  scope: RecapScope;
  language?: AppLanguage;
  outputFormat?: OutputFormat;
  projectQuery?: string;
  contextUrl?: string;
  linkedinUrl?: string;
  interviewContext?: {
    role?: string;
    proudestMoment?: string;
    highlights?: string;
  };
  sources: ArtifactSourceId[];
  artifactCategories?: ArtifactCategory[];
  metrics: {
    total_threads: number;
    active_months: number;
    est_deep_work_hours: number;
    peak_month: string;
  };
  monthly_distribution: Array<{ month: string; count: number }>;
  threads: Array<{
    source: ArtifactSourceId;
    category?: ArtifactCategory;
    title: string;
    date: string;
    messages: number;
    depth_score: number;
    prompts: string[];
  }>;
}

const VALID_SOURCES = new Set<ArtifactSourceId>([
  'chatgpt',
  'claude',
  'gemini',
  'whatsapp',
  'slack',
  'docs',
  'media',
]);

const VALID_CATEGORIES = new Set<ArtifactCategory>([
  'ai_chats',
  'docs_notes',
  'design_media',
]);

const VALID_SCOPES = new Set<RecapScope>(['project', 'full_year', 'research']);
const VALID_LANGUAGES = new Set<AppLanguage>(['en', 'fr', 'es']);
const VALID_OUTPUT_FORMATS = new Set<OutputFormat>([
  'slides',
  'social_cards',
  'infographic',
  'video_storyboard',
]);
const VALID_SLIDE_TYPES: SlideType[] = [
  'cover',
  'stat',
  'theme',
  'breakthrough',
  'evolution',
  'signoff',
];

export const QUIETWRAPPED_JSON_SCHEMA = {
  type: 'object',
  properties: {
    profile: {
      type: 'object',
      properties: {
        archetype_title: {
          type: 'string',
          description:
            "Sharp 2-4 word journey archetype title, e.g. 'The Silent Architect' or 'The Relentless Researcher'",
        },
        archetype_tagline: {
          type: 'string',
          description:
            'Crisp, sharp 1-sentence editorial summary of their behind-the-scenes work and journey.',
        },
        scope_label: {
          type: 'string',
          description:
            "Uppercase label such as 'PROJECT WRAP: ATLAS', '2026 YEAR IN REVIEW', or 'RESEARCH JOURNEY'",
        },
      },
      required: ['archetype_title', 'archetype_tagline', 'scope_label'],
    },
    metrics: {
      type: 'object',
      properties: {
        total_threads: { type: 'number' },
        active_months: { type: 'number' },
        est_deep_work_hours: { type: 'number' },
        peak_month: { type: 'string' },
      },
      required: ['total_threads', 'active_months', 'est_deep_work_hours', 'peak_month'],
    },
    slides: {
      type: 'array',
      description: 'Exactly 6 editorial story deck cards cycling dark, light, and accent polarity.',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: {
            type: 'string',
            enum: ['cover', 'stat', 'theme', 'breakthrough', 'evolution', 'signoff'],
          },
          polarity: {
            type: 'string',
            enum: ['dark', 'light', 'accent'],
          },
          index_label: { type: 'string' },
          eyebrow: { type: 'string' },
          headline: { type: 'string' },
          highlight_stat: { type: 'string' },
          body: { type: 'string' },
          footer_note: { type: 'string' },
        },
        required: ['id', 'type', 'polarity', 'index_label', 'eyebrow', 'headline', 'body'],
      },
    },
    standout_post: {
      type: 'string',
      description:
        'Ready-to-publish LinkedIn/X proof-of-work post celebrating behind-the-scenes progress, 3-4 short paragraphs, crisp editorial tone, zero hashtags.',
    },
  },
  required: ['profile', 'metrics', 'slides', 'standout_post'],
} as const;

function isPrivateHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  return /^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(lower);
}

function parseSafePublicUrl(rawUrl: string): string | null {
  try {
    const withProtocol = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const parsed = new URL(withProtocol);
    const host = parsed.hostname.toLowerCase();
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      host.includes('.') &&
      !isPrivateHostname(host)
    ) {
      return `https://${host}${parsed.pathname.replace(/\/+$/, '').slice(0, 140)}`;
    }
    return null;
  } catch {
    return null;
  }
}

export function validateSynthesisRequest(
  body: unknown,
): { ok: true; data: SynthesisRequestPayload } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const raw = body as Record<string, unknown>;
  const scope =
    typeof raw.scope === 'string' && VALID_SCOPES.has(raw.scope as RecapScope)
      ? (raw.scope as RecapScope)
      : null;
  if (!scope) {
    return { ok: false, error: "Invalid scope. Expected 'project', 'full_year', or 'research'." };
  }

  const outputFormat: OutputFormat =
    typeof raw.outputFormat === 'string' &&
    VALID_OUTPUT_FORMATS.has(raw.outputFormat as OutputFormat)
      ? (raw.outputFormat as OutputFormat)
      : 'slides';
  if (raw.outputFormat !== undefined && !VALID_OUTPUT_FORMATS.has(raw.outputFormat as OutputFormat)) {
    return { ok: false, error: 'Unsupported output format requested.' };
  }

  let language: AppLanguage = 'en';
  if (raw.language !== undefined) {
    if (typeof raw.language === 'string' && VALID_LANGUAGES.has(raw.language as AppLanguage)) {
      language = raw.language as AppLanguage;
    } else {
      return { ok: false, error: "Unsupported language. Expected 'en', 'fr', or 'es'." };
    }
  }

  const projectQuery =
    typeof raw.projectQuery === 'string' ? raw.projectQuery.trim().slice(0, 160) : undefined;
  if (scope === 'project' && !projectQuery) {
    return { ok: false, error: 'Project name or focus keywords are required for a Project Wrap.' };
  }

  let contextUrl: string | undefined;
  const rawContext =
    typeof raw.contextUrl === 'string' && raw.contextUrl.trim()
      ? raw.contextUrl.trim()
      : typeof raw.linkedinUrl === 'string' && raw.linkedinUrl.trim()
        ? raw.linkedinUrl.trim()
        : '';

  if (rawContext) {
    if (/^(javascript|data|vbscript|file):/i.test(rawContext)) {
      return { ok: false, error: 'Context URL must use a valid public https:// address.' };
    }
    const safeUrl = parseSafePublicUrl(rawContext);
    if (!safeUrl) {
      return { ok: false, error: 'Invalid context URL format.' };
    }
    contextUrl = safeUrl;
  }

  if (!Array.isArray(raw.sources) || raw.sources.length === 0 || raw.sources.length > 6) {
    return { ok: false, error: 'Provide between 1 and 6 valid artifact sources.' };
  }

  const sources: ArtifactSourceId[] = [];
  for (const s of raw.sources) {
    if (typeof s === 'string' && VALID_SOURCES.has(s as ArtifactSourceId)) {
      sources.push(s as ArtifactSourceId);
    } else {
      return { ok: false, error: 'Unsupported artifact source in request.' };
    }
  }

  const artifactCategories: ArtifactCategory[] = [];
  if (Array.isArray(raw.artifactCategories)) {
    for (const c of raw.artifactCategories) {
      if (typeof c === 'string' && VALID_CATEGORIES.has(c as ArtifactCategory)) {
        artifactCategories.push(c as ArtifactCategory);
      }
    }
  }

  if (!raw.metrics || typeof raw.metrics !== 'object') {
    return { ok: false, error: 'Missing metrics summary in payload.' };
  }
  const m = raw.metrics as Record<string, unknown>;
  const total_threads = Number(m.total_threads);
  const active_months = Number(m.active_months);
  const est_deep_work_hours = Number(m.est_deep_work_hours);
  const peak_month =
    typeof m.peak_month === 'string' ? m.peak_month.trim().slice(0, 40) : 'Recent';

  if (
    !Number.isFinite(total_threads) ||
    total_threads < 1 ||
    !Number.isFinite(active_months) ||
    active_months < 1 ||
    !Number.isFinite(est_deep_work_hours) ||
    est_deep_work_hours < 0
  ) {
    return { ok: false, error: 'Invalid metrics values in payload.' };
  }

  if (!Array.isArray(raw.threads) || raw.threads.length === 0) {
    return { ok: false, error: 'At least one parsed artifact or session is required.' };
  }

  const threads = raw.threads.slice(0, 65).map((item, idx) => {
    const t = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const src =
      typeof t.source === 'string' && VALID_SOURCES.has(t.source as ArtifactSourceId)
        ? (t.source as ArtifactSourceId)
        : sources[0];
    const cat =
      typeof t.category === 'string' && VALID_CATEGORIES.has(t.category as ArtifactCategory)
        ? (t.category as ArtifactCategory)
        : undefined;
    const prompts = Array.isArray(t.prompts)
      ? t.prompts
          .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
          .slice(0, 3)
          .map((p) => p.trim().slice(0, 240))
      : [];

    return {
      source: src,
      category: cat,
      title:
        typeof t.title === 'string' && t.title.trim()
          ? t.title.trim().slice(0, 120)
          : `Artifact ${idx + 1}`,
      date: typeof t.date === 'string' ? t.date.trim().slice(0, 20) : 'undated',
      messages: Number.isFinite(Number(t.messages)) ? Math.max(1, Math.round(Number(t.messages))) : 1,
      depth_score: Number.isFinite(Number(t.depth_score))
        ? Math.max(0, Math.round(Number(t.depth_score)))
        : 10,
      prompts,
    };
  });

  const monthly_distribution = Array.isArray(raw.monthly_distribution)
    ? raw.monthly_distribution
        .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
        .slice(0, 24)
        .map((d) => ({
          month: String(d.month ?? '').slice(0, 20),
          count: Math.max(0, Math.round(Number(d.count) || 0)),
        }))
    : [];

  let interviewContext: SynthesisRequestPayload['interviewContext'];
  if (
    raw.interviewContext &&
    typeof raw.interviewContext === 'object' &&
    !Array.isArray(raw.interviewContext)
  ) {
    const ic = raw.interviewContext as Record<string, unknown>;
    const role = typeof ic.role === 'string' ? ic.role.trim().slice(0, 400) : '';
    const proudestMoment =
      typeof ic.proudestMoment === 'string' ? ic.proudestMoment.trim().slice(0, 400) : '';
    const highlights = typeof ic.highlights === 'string' ? ic.highlights.trim().slice(0, 400) : '';
    if (role || proudestMoment || highlights) {
      interviewContext = {
        ...(role ? { role } : {}),
        ...(proudestMoment ? { proudestMoment } : {}),
        ...(highlights ? { highlights } : {}),
      };
    }
  }

  return {
    ok: true,
    data: {
      scope,
      language,
      outputFormat,
      projectQuery,
      contextUrl,
      linkedinUrl: contextUrl,
      interviewContext,
      sources,
      artifactCategories: artifactCategories.length > 0 ? artifactCategories : undefined,
      metrics: {
        total_threads: Math.round(total_threads),
        active_months: Math.round(active_months),
        est_deep_work_hours: Math.round(est_deep_work_hours),
        peak_month,
      },
      monthly_distribution,
      threads,
    },
  };
}

export function normalizeRecapResponse(
  raw: unknown,
  fallbackMetrics: SynthesisRequestPayload['metrics'],
  scopeLabelFallback: string,
): QuietWrappedRecap {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Synthesis output was not a valid JSON object.');
  }

  const obj = raw as Record<string, unknown>;
  const profileObj = (obj.profile && typeof obj.profile === 'object' ? obj.profile : {}) as Record<
    string,
    unknown
  >;
  const metricsObj = (obj.metrics && typeof obj.metrics === 'object' ? obj.metrics : {}) as Record<
    string,
    unknown
  >;
  const rawSlides = Array.isArray(obj.slides) ? obj.slides : [];

  if (rawSlides.length === 0) {
    throw new Error('Synthesis output returned zero slides.');
  }

  const totalSlides = Math.min(Math.max(rawSlides.length, 1), 8);
  const polarityCycle: SlidePolarity[] = ['dark', 'light', 'accent'];
  const slides: QuietWrappedSlide[] = rawSlides.slice(0, totalSlides).map((item, idx) => {
    const s = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const expectedPolarity: SlidePolarity = polarityCycle[idx % polarityCycle.length];
    const rawType =
      typeof s.type === 'string'
        ? (s.type as SlideType)
        : VALID_SLIDE_TYPES[idx % VALID_SLIDE_TYPES.length];
    const type: SlideType = VALID_SLIDE_TYPES.includes(rawType)
      ? rawType
      : VALID_SLIDE_TYPES[idx % VALID_SLIDE_TYPES.length];

    const indexLabel = `${String(idx + 1).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}`;

    return {
      id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `slide_${idx + 1}`,
      type,
      polarity: expectedPolarity,
      index_label: indexLabel,
      eyebrow:
        typeof s.eyebrow === 'string' && s.eyebrow.trim()
          ? s.eyebrow.trim().toUpperCase()
          : type.toUpperCase(),
      headline:
        typeof s.headline === 'string' && s.headline.trim()
          ? s.headline.trim()
          : 'Proof of Work, Wrapped',
      highlight_stat:
        typeof s.highlight_stat === 'string' && s.highlight_stat.trim()
          ? s.highlight_stat.trim()
          : undefined,
      body:
        typeof s.body === 'string' && s.body.trim()
          ? s.body.trim()
          : 'Behind the quiet drafts and private iterations, durable work compounded across every milestone.',
      footer_note:
        typeof s.footer_note === 'string' && s.footer_note.trim()
          ? s.footer_note.trim()
          : undefined,
    };
  });

  const standoutPost =
    typeof obj.standout_post === 'string' && obj.standout_post.trim()
      ? obj.standout_post.trim()
      : 'Most of the work that mattered lived in drafts, handoff notes, and late-night iterations before launch. Here is the proof of work behind the finished story.';

  return {
    profile: {
      archetype_title:
        typeof profileObj.archetype_title === 'string' && profileObj.archetype_title.trim()
          ? profileObj.archetype_title.trim()
          : 'The Silent Architect',
      archetype_tagline:
        typeof profileObj.archetype_tagline === 'string' && profileObj.archetype_tagline.trim()
          ? profileObj.archetype_tagline.trim()
          : 'Relentless behind-the-scenes iteration turned into durable proof of work.',
      scope_label:
        typeof profileObj.scope_label === 'string' && profileObj.scope_label.trim()
          ? profileObj.scope_label.trim().toUpperCase()
          : scopeLabelFallback.toUpperCase(),
    },
    metrics: {
      total_threads: Number.isFinite(Number(metricsObj.total_threads))
        ? Math.round(Number(metricsObj.total_threads))
        : fallbackMetrics.total_threads,
      active_months: Number.isFinite(Number(metricsObj.active_months))
        ? Math.round(Number(metricsObj.active_months))
        : fallbackMetrics.active_months,
      est_deep_work_hours: Number.isFinite(Number(metricsObj.est_deep_work_hours))
        ? Math.round(Number(metricsObj.est_deep_work_hours))
        : fallbackMetrics.est_deep_work_hours,
      peak_month:
        typeof metricsObj.peak_month === 'string' && metricsObj.peak_month.trim()
          ? metricsObj.peak_month.trim()
          : fallbackMetrics.peak_month,
    },
    slides,
    standout_post: standoutPost,
  };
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

const LANGUAGE_DIRECTIVES: Record<AppLanguage, string> = {
  en: 'English — sharp, understated modern editorial English.',
  fr: 'French (Français) — sharp, minimal, idiomatic editorial French (no anglicisms unless standard in tech/design, no stiff literal translations).',
  es: 'Spanish (Español) — sharp, minimal, natural editorial Spanish (punchy, clean phrasing, never robotic literal translations).',
};

export function buildSystemInstruction(language: AppLanguage = 'en'): string {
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

  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: buildUserPrompt(payload),
        system_instruction: buildSystemInstruction(payload.language ?? 'en'),
        generation_config: {
          thinking_level: 'minimal',
        },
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
        await sleep(400);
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
