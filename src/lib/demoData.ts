import type { QuietWrappedRecap } from '../types/quietwrapped';

export const DEMO_RECAP: QuietWrappedRecap = {
  profile: {
    archetype_title: 'The Silent Architect',
    archetype_tagline:
      'While feeds chased hot takes, you spent 218 private hours turning PRDs, Figma handoffs, notes, and deep working sessions into shipped proof of work.',
    scope_label: 'PROJECT WRAP // 2026',
  },
  metrics: {
    total_threads: 314,
    active_months: 11,
    est_deep_work_hours: 218,
    peak_month: 'October 2026',
  },
  slides: [
    {
      id: 'slide_1',
      type: 'cover',
      polarity: 'dark',
      index_label: '01 / 06',
      eyebrow: 'WRAPPA // STORY ARCHETYPE',
      headline: 'The Silent Architect',
      highlight_stat: '2026',
      body: 'Zero viral threads. Three hundred fourteen working artifacts—docs, design specs, and deep sessions—compounded into one shipped story.',
      footer_note: 'DOCS + DESIGN HANDOFFS + AI CHATS',
    },
    {
      id: 'slide_2',
      type: 'stat',
      polarity: 'light',
      index_label: '02 / 06',
      eyebrow: 'DEEP WORK VOLUME',
      headline: 'Hours Behind The Scenes',
      highlight_stat: '218 HRS',
      body: 'Across eleven consecutive months, your drafts and working notes pushed six revisions past the first obvious answer.',
      footer_note: 'PEAK VELOCITY: OCTOBER 2026 (46 ARTIFACTS)',
    },
    {
      id: 'slide_3',
      type: 'theme',
      polarity: 'accent',
      index_label: '03 / 06',
      eyebrow: 'CORE OBSESSION',
      headline: 'Clarity, Craft & Precision',
      highlight_stat: '42%',
      body: 'Nearly half your milestone notes and handoffs circled one standard: deterministic systems and interfaces that hold up in production.',
      footer_note: 'TOP CLUSTER: END-TO-END PRODUCT DELIVERY',
    },
    {
      id: 'slide_4',
      type: 'breakthrough',
      polarity: 'dark',
      index_label: '04 / 06',
      eyebrow: 'THE TURNING POINT',
      headline: 'From Rough Drafts To Launch',
      body: 'In September you cut scope by half, locked the Figma handoff specs, and shipped a tight v1 backed by real user testing.',
      footer_note: 'INFLECTION LOGGED: Q3 — Q4 2026',
    },
    {
      id: 'slide_5',
      type: 'evolution',
      polarity: 'light',
      index_label: '05 / 06',
      eyebrow: 'CRAFT EVOLUTION',
      headline: 'Shorter Specs, Sharper Proof',
      body: 'Your Q1 docs stretched three pages of open questions. By November, every sprint brief arrived with exact trade-offs and edge cases.',
      footer_note: 'SIGNAL DENSITY UP ACROSS 11 MONTHS',
    },
    {
      id: 'slide_6',
      type: 'signoff',
      polarity: 'accent',
      index_label: '06 / 06',
      eyebrow: 'PROOF OF WORK',
      headline: 'Built Without An Audience',
      highlight_stat: '314',
      body: 'The best journeys rarely look loud while they are happening. Here is the wrapped proof that every iteration counted.',
      footer_note: 'WRAPPA // EDITION 2026',
    },
  ],
  standout_post: `I shared almost nothing publicly while building this year. Looking at my social feed, it would be easy to assume it was a quiet stretch.

Looking at my actual project artifacts told a completely different story: 314 working artifacts across PRDs, Figma handoffs, research notes, and AI working sessions—adding up to 218 estimated hours of focused execution over eleven months.

The biggest shift was not a new tool. Somewhere around September, my specs got shorter and sharper—moving from open-ended brainstorming to crisp constraints, tested prototypes, and clear launch milestones.

If your best work happened inside docs, drafts, and late-night iterations, it still deserves a clean wrap. Proof of work compounds even when nobody is watching.`,
};

export const DEMO_SOURCE_META = {
  sourcesLabel: 'Docs + Design Handoffs + AI Chats (Demo)',
  isDemo: true,
};
