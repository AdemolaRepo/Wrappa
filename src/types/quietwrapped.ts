export type AISourceId = 'chatgpt' | 'claude' | 'gemini';

export type ChatSourceId = AISourceId | 'whatsapp' | 'slack';

export type ArtifactCategory = 'ai_chats' | 'docs_notes' | 'design_media';

export type ArtifactSourceId = ChatSourceId | 'docs' | 'media';

export type RecapScope = 'project' | 'full_year' | 'research';

export type AppLanguage = 'en' | 'fr' | 'es';

export type OutputFormat =
  | 'slides'
  | 'social_cards'
  | 'infographic'
  | 'video_storyboard';

export type AudiencePresetId = 'pm' | 'designer' | 'researcher' | 'builder';

export type AppStage = 'INTAKE' | 'SYNTHESIZING' | 'STUDIO';

export type SlideType =
  | 'cover'
  | 'stat'
  | 'theme'
  | 'breakthrough'
  | 'evolution'
  | 'signoff';

export type SlidePolarity = 'dark' | 'light' | 'accent';

export interface InterviewContext {
  role: string;
  proudestMoment: string;
  highlights: string;
}

export interface SlideImageAsset {
  id: string;
  name: string;
  caption: string;
  dataUrl: string;
  width?: number;
  height?: number;
}

export interface ParsedThread {
  id: string;
  source: ArtifactSourceId;
  category?: ArtifactCategory;
  title: string;
  date: string; // YYYY-MM-DD or empty if unknown
  monthKey: string; // YYYY-MM or empty if unknown
  messageCount: number;
  userMessageCount: number;
  charCount: number;
  samplePrompts: string[];
}

export interface MediaMetadata {
  kind: 'image' | 'video' | 'design_file';
  mimeType: string;
  width?: number;
  height?: number;
  durationSec?: number;
  previewUrl?: string; // local blob URL for raster image thumbnails only
  dataUrl?: string; // local base64 raster data URL (never sent to backend; CORS-safe for canvas export)
}

export interface UploadedSourceFile {
  id?: string;
  source: ArtifactSourceId;
  category?: ArtifactCategory;
  fileName: string;
  fileSizeBytes: number;
  rawThreadCount: number;
  meaningfulThreadCount: number;
  threads: ParsedThread[];
  mediaMeta?: MediaMetadata;
}

export interface CompactThreadSummary {
  source: ArtifactSourceId;
  category?: ArtifactCategory;
  title: string;
  date: string;
  messages: number;
  depth_score: number;
  prompts: string[];
}

export interface ComputedMetrics {
  total_threads: number;
  active_months: number;
  est_deep_work_hours: number;
  peak_month: string;
  matched_threads: number;
  estimated_tokens: number;
}

export interface SynthesisRequestPayload {
  scope: RecapScope;
  language?: AppLanguage;
  outputFormat?: OutputFormat;
  projectQuery?: string;
  contextUrl?: string;
  linkedinUrl?: string;
  interviewContext?: Partial<InterviewContext>;
  sources: ArtifactSourceId[];
  artifactCategories?: ArtifactCategory[];
  metrics: {
    total_threads: number;
    active_months: number;
    est_deep_work_hours: number;
    peak_month: string;
  };
  monthly_distribution: Array<{ month: string; count: number }>;
  threads: CompactThreadSummary[];
}

export interface QuietWrappedSlide {
  id: string;
  type: SlideType;
  polarity: SlidePolarity;
  index_label: string;
  eyebrow: string;
  headline: string;
  highlight_stat?: string;
  body: string;
  footer_note?: string;
  image_url?: string;
  image_caption?: string;
}

export interface QuietWrappedRecap {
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
