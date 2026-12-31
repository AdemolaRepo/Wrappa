import type {
  OutputFormat,
  QuietWrappedRecap,
  QuietWrappedSlide,
  SlidePolarity,
  SlideType,
} from '../types/quietwrapped';

/**
 * Verbatim schema limits synchronized with firebase-blueprint.json and firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
  DISPLAY_NAME_MAX: 120,
  EMAIL_MAX: 254,
  PHOTO_URL_MAX: 500,
  TITLE_MAX: 120,
  SCOPE_LABEL_MAX: 80,
  SOURCES_LABEL_MAX: 160,
  ARCHETYPE_TITLE_MAX: 120,
  ARCHETYPE_TAGLINE_MAX: 300,
  PEAK_MONTH_MAX: 40,
  SLIDES_MAX: 6,
  SLIDE_INDEX_LABEL_MAX: 16,
  SLIDE_EYEBROW_MAX: 80,
  SLIDE_HEADLINE_MAX: 160,
  SLIDE_STAT_MAX: 40,
  SLIDE_BODY_MAX: 800,
  SLIDE_FOOTER_MAX: 140,
  SLIDE_CAPTION_MAX: 80,
  STANDOUT_POST_MAX: 4000,
  FEEDBACK_COMMENT_MAX: 1000,
} as const;

const VALID_OUTPUT_FORMATS = new Set<OutputFormat>([
  'slides',
  'social_cards',
  'infographic',
  'video_storyboard',
]);

const VALID_SLIDE_TYPES = new Set<SlideType>([
  'cover',
  'stat',
  'theme',
  'breakthrough',
  'evolution',
  'signoff',
]);

const VALID_POLARITIES = new Set<SlidePolarity>(['dark', 'light', 'accent']);

export interface FirestoreSlideRecord {
  id: string;
  type: SlideType;
  polarity: SlidePolarity;
  index_label: string;
  eyebrow: string;
  headline: string;
  highlight_stat?: string;
  body: string;
  footer_note?: string;
  image_caption?: string;
}

export interface SavedWrapRecord {
  id: string;
  ownerId: string;
  title: string;
  scopeLabel: string;
  sourcesLabel: string;
  outputFormat: OutputFormat;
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
  slides: FirestoreSlideRecord[];
  standout_post: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export function isValidFirestoreId(id: string): boolean {
  return BLUEPRINT_LIMITS.ID_PATTERN.test(id);
}

export function generateSafeDocId(prefix = 'wrap'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'doc';
  const rand = Math.random().toString(36).slice(2, 10);
  return `${cleanPrefix}-${Date.now()}-${rand}`;
}

function clampRequired(raw: unknown, fallback: string, maxLen: number): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  const value = trimmed || fallback;
  return value.slice(0, maxLen);
}

function clampOptional(raw: unknown, maxLen: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function clampNumber(raw: unknown, min: number, max: number): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

/**
 * Strip base64 image_url payloads and strictly enforce all blueprint bounds before writing to Firestore.
 */
export function sanitizeSlideForFirestore(
  slide: QuietWrappedSlide,
  index: number,
): FirestoreSlideRecord {
  const safeId = isValidFirestoreId(slide.id) ? slide.id : `slide-${index + 1}`;
  const safeType: SlideType = VALID_SLIDE_TYPES.has(slide.type) ? slide.type : 'theme';
  const safePolarity: SlidePolarity = VALID_POLARITIES.has(slide.polarity)
    ? slide.polarity
    : 'dark';

  const record: FirestoreSlideRecord = {
    id: safeId,
    type: safeType,
    polarity: safePolarity,
    index_label: clampRequired(
      slide.index_label,
      `${String(index + 1).padStart(2, '0')}/06`,
      BLUEPRINT_LIMITS.SLIDE_INDEX_LABEL_MAX,
    ),
    eyebrow: clampRequired(slide.eyebrow, 'WRAPPA', BLUEPRINT_LIMITS.SLIDE_EYEBROW_MAX),
    headline: clampRequired(slide.headline, 'Untitled Card', BLUEPRINT_LIMITS.SLIDE_HEADLINE_MAX),
    body: clampRequired(slide.body, 'Summary card.', BLUEPRINT_LIMITS.SLIDE_BODY_MAX),
  };

  const stat = clampOptional(slide.highlight_stat, BLUEPRINT_LIMITS.SLIDE_STAT_MAX);
  if (stat) record.highlight_stat = stat;

  const footer = clampOptional(slide.footer_note, BLUEPRINT_LIMITS.SLIDE_FOOTER_MAX);
  if (footer) record.footer_note = footer;

  const caption = clampOptional(slide.image_caption, BLUEPRINT_LIMITS.SLIDE_CAPTION_MAX);
  if (caption) record.image_caption = caption;

  return record;
}

export function buildFirestoreWrapPayload(input: {
  id: string;
  ownerId: string;
  recap: QuietWrappedRecap;
  sourcesLabel: string;
  outputFormat: OutputFormat;
}) {
  if (!isValidFirestoreId(input.id)) {
    throw new Error('Invalid wrap document ID.');
  }
  if (!isValidFirestoreId(input.ownerId)) {
    throw new Error('Invalid owner UID.');
  }

  const safeFormat: OutputFormat = VALID_OUTPUT_FORMATS.has(input.outputFormat)
    ? input.outputFormat
    : 'slides';

  const safeSlides = (input.recap.slides || [])
    .slice(0, BLUEPRINT_LIMITS.SLIDES_MAX)
    .map((s, idx) => sanitizeSlideForFirestore(s, idx));

  if (safeSlides.length === 0) {
    throw new Error('Cannot save a wrap with zero slides.');
  }

  const scopeLabel = clampRequired(
    input.recap.profile.scope_label,
    'WRAPPA',
    BLUEPRINT_LIMITS.SCOPE_LABEL_MAX,
  );
  const archetypeTitle = clampRequired(
    input.recap.profile.archetype_title,
    'Untitled Wrap',
    BLUEPRINT_LIMITS.ARCHETYPE_TITLE_MAX,
  );

  return {
    id: input.id,
    ownerId: input.ownerId,
    title: archetypeTitle.slice(0, BLUEPRINT_LIMITS.TITLE_MAX),
    scopeLabel,
    sourcesLabel: clampRequired(
      input.sourcesLabel,
      'Uploaded Artifacts',
      BLUEPRINT_LIMITS.SOURCES_LABEL_MAX,
    ),
    outputFormat: safeFormat,
    profile: {
      archetype_title: archetypeTitle,
      archetype_tagline: clampRequired(
        input.recap.profile.archetype_tagline,
        'Behind-the-scenes proof of work.',
        BLUEPRINT_LIMITS.ARCHETYPE_TAGLINE_MAX,
      ),
      scope_label: scopeLabel,
    },
    metrics: {
      total_threads: clampNumber(input.recap.metrics.total_threads, 0, 1_000_000),
      active_months: clampNumber(input.recap.metrics.active_months, 0, 120),
      est_deep_work_hours: clampNumber(input.recap.metrics.est_deep_work_hours, 0, 100_000),
      peak_month: clampRequired(
        input.recap.metrics.peak_month,
        'Recent',
        BLUEPRINT_LIMITS.PEAK_MONTH_MAX,
      ),
    },
    slides: safeSlides,
    standout_post: clampRequired(
      input.recap.standout_post,
      'Shipped behind the scenes.',
      BLUEPRINT_LIMITS.STANDOUT_POST_MAX,
    ),
  };
}

export function buildFirestoreUserPayload(input: {
  uid: string;
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
}) {
  if (!isValidFirestoreId(input.uid)) {
    throw new Error('Invalid Firebase UID.');
  }
  const email = clampRequired(input.email, '', BLUEPRINT_LIMITS.EMAIL_MAX);
  if (email.length < 3) {
    throw new Error('User profile requires a valid verified email.');
  }

  const base: {
    uid: string;
    displayName: string;
    email: string;
    photoURL?: string;
  } = {
    uid: input.uid,
    displayName: clampRequired(
      input.displayName,
      email.split('@')[0] || 'WRAPPA Builder',
      BLUEPRINT_LIMITS.DISPLAY_NAME_MAX,
    ),
    email,
  };

  const photo = clampOptional(input.photoURL, BLUEPRINT_LIMITS.PHOTO_URL_MAX);
  if (photo && /^https?:\/\//i.test(photo)) {
    base.photoURL = photo;
  }

  return base;
}

export function buildFirestoreFeedbackPayload(input: {
  ownerId: string;
  rating: number;
  comment: string;
  scopeLabel: string;
}) {
  if (!isValidFirestoreId(input.ownerId)) {
    throw new Error('Invalid owner UID.');
  }
  const rating = Math.round(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Feedback rating must be an integer between 1 and 5.');
  }

  return {
    ownerId: input.ownerId,
    rating,
    comment: (input.comment || '').trim().slice(0, BLUEPRINT_LIMITS.FEEDBACK_COMMENT_MAX),
    scopeLabel: clampRequired(input.scopeLabel, 'STUDIO', BLUEPRINT_LIMITS.SCOPE_LABEL_MAX),
  };
}
