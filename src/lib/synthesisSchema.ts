import type {
  AppLanguage,
  ArtifactCategory,
  ArtifactSourceId,
  OutputFormat,
  QuietWrappedRecap,
  QuietWrappedSlide,
  RecapScope,
  SlidePolarity,
  SlideType,
  SynthesisRequestPayload,
} from '../types/quietwrapped';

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
          description: "Sharp 2-4 word journey archetype title, e.g. 'The Silent Architect' or 'The Relentless Researcher'",
        },
        archetype_tagline: {
          type: 'string',
          description: 'Crisp, sharp 1-sentence editorial summary of their behind-the-scenes work and journey.',
        },
        scope_label: {
          type: 'string',
          description: "Uppercase label such as 'PROJECT WRAP: ATLAS', '2026 YEAR IN REVIEW', or 'RESEARCH JOURNEY'",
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
  const peak_month = typeof m.peak_month === 'string' ? m.peak_month.trim().slice(0, 40) : 'Recent';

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

  const threads = raw.threads.slice(0, 140).map((item, idx) => {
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
          .slice(0, 4)
          .map((p) => p.trim().slice(0, 320))
      : [];

    return {
      source: src,
      category: cat,
      title: typeof t.title === 'string' && t.title.trim() ? t.title.trim().slice(0, 120) : `Artifact ${idx + 1}`,
      date: typeof t.date === 'string' ? t.date.trim().slice(0, 20) : 'undated',
      messages: Number.isFinite(Number(t.messages)) ? Math.max(1, Math.round(Number(t.messages))) : 1,
      depth_score: Number.isFinite(Number(t.depth_score)) ? Math.max(0, Math.round(Number(t.depth_score))) : 10,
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
  if (raw.interviewContext && typeof raw.interviewContext === 'object' && !Array.isArray(raw.interviewContext)) {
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

/**
 * Normalize and enforce strict WRAPPA output contract (including 3-polarity
 * dark -> light -> accent slide rhythm and exact index labels).
 */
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
    const rawType = typeof s.type === 'string' ? (s.type as SlideType) : VALID_SLIDE_TYPES[idx % VALID_SLIDE_TYPES.length];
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

  const comment =
    typeof raw.comment === 'string' ? raw.comment.trim().slice(0, 1000) : '';
  const scope =
    typeof raw.scope === 'string' && raw.scope.trim()
      ? raw.scope.trim().slice(0, 120)
      : 'UNKNOWN';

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
