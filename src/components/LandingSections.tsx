import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  Code2,
  Layers,
  Plus,
} from 'lucide-react';
import type { AudiencePresetId } from '../types/quietwrapped';

const MARQUEE_ITEMS = [
  'PROJECTS',
  'NOTES',
  'RESEARCH',
  'DESIGN HANDOFFS',
  'AI CHATS',
  'SCREENSHOTS',
  'YOUR STORY',
];

const AUDIENCE_CARDS: Array<{
  id: AudiencePresetId;
  tag: string;
  title: string;
  copy: string;
  presetLabel: string;
  Icon: typeof Briefcase;
}> = [
  {
    id: 'builder',
    tag: '01 // BUILD',
    title: 'Builders & Engineers',
    copy: 'Code logs, PRs, architecture notes, & AI threads.',
    presetLabel: 'PRE-FILL YEAR IN REVIEW',
    Icon: Code2,
  },
  {
    id: 'pm',
    tag: '02 // PRODUCT',
    title: 'Product & Strategy',
    copy: 'PRDs, sprint notes, & launch milestones down to MVP.',
    presetLabel: 'PRE-FILL PROJECT WRAP',
    Icon: Briefcase,
  },
  {
    id: 'designer',
    tag: '03 // DESIGN',
    title: 'Designers',
    copy: 'Figma exports, handoff docs, & visual iterations.',
    presetLabel: 'PRE-FILL DESIGN WRAP',
    Icon: Layers,
  },
  {
    id: 'researcher',
    tag: '04 // RESEARCH',
    title: 'Researchers & Students',
    copy: 'Thesis drafts, supervisor feedback, & study journeys.',
    presetLabel: 'PRE-FILL RESEARCH JOURNEY',
    Icon: BookOpen,
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do you store my uploaded files or private work?',
    a: 'No. Your docs, notes, screenshots, and AI chat exports are parsed locally inside your browser tab. Raw files never leave your device, and only compact structured summaries are sent for editorial synthesis with server-side storage disabled.',
  },
  {
    q: 'What journey artifacts can I upload?',
    a: 'Mix and match across three categories: AI Chats (ChatGPT, Claude, and Gemini exports), Docs & Notes (.md, .txt, .pdf, .docx, Notion/Obsidian exports), and Design & Media (screenshots .png/.jpg, Figma exports/notes, and video grabs .mp4/.mov).',
  },
  {
    q: 'Which wrap formats can I generate?',
    a: 'Choose your preferred framing before generating or switch live inside the Studio: Slides / Deck (interactive + PDF export), Social Cards (1080 × 1350 PNG prints), Infographic (vertical summary sheet), or Video Storyboard (animated preview with MP4 export coming soon).',
  },
  {
    q: 'Can I edit my wrap before exporting?',
    a: 'Yes. Every single card in the WRAPPA Studio is live-editable—rewrite headlines, highlight stats, body copy, footers, or flip individual cards between Dark (#0A0A0A), Light (#FFFFFF), and Acid Lime (#D4FF00) polarity before downloading PNGs or a PDF deck.',
  },
];

interface BuiltForStripProps {
  activePreset: AudiencePresetId | null;
  onSelectAudience: (preset: AudiencePresetId) => void;
}

export function BuiltForStrip({ activePreset, onSelectAudience }: BuiltForStripProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      aria-labelledby="built-for-heading"
      className="mx-auto w-full max-w-[1200px] px-5 pt-6 pb-8 sm:px-6 lg:px-10"
    >
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E5E5E5] pb-3">
        <h2
          id="built-for-heading"
          className="font-mono-label text-xs font-medium text-[#0A0A0A]"
        >
          BUILT FOR EVERY KIND OF PROOF OF WORK
        </h2>
        <span className="font-mono-label text-[11px] text-[#525252]">
          CLICK A ROLE TO PRE-FILL YOUR WRAP SCOPE
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {AUDIENCE_CARDS.map(({ id, tag, title, copy, presetLabel, Icon }) => {
          const isSelected = activePreset === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectAudience(id)}
              aria-pressed={isSelected}
              className={`group flex flex-col justify-between border p-6 text-left transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] ${
                isSelected
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF] shadow-[4px_4px_0px_#D4FF00]'
                  : 'border-[#0A0A0A] bg-[#FFFFFF] text-[#0A0A0A] hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#0A0A0A]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`font-mono-label px-2 py-0.5 text-[10px] font-medium ${
                      isSelected
                        ? 'bg-[#D4FF00] text-[#0A0A0A]'
                        : 'border border-[#0A0A0A] bg-[#F7F7F5] text-[#0A0A0A] group-hover:bg-[#D4FF00]'
                    }`}
                  >
                    {tag}
                  </span>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isSelected ? 'text-[#D4FF00]' : 'text-[#0A0A0A]'
                    }`}
                    aria-hidden="true"
                  />
                </div>

                <h3 className="font-display mt-5 text-xl font-bold tracking-[-0.03em]">
                  {title}
                </h3>

                <p
                  className={`mt-2.5 text-sm leading-relaxed ${
                    isSelected ? 'text-[#D4D4D4]' : 'text-[#525252]'
                  }`}
                >
                  {copy}
                </p>
              </div>

              <div
                className={`mt-6 flex items-center justify-between border-t pt-3.5 font-mono-label text-[10px] font-medium ${
                  isSelected
                    ? 'border-[#262626] text-[#D4FF00]'
                    : 'border-[#E5E5E5] text-[#0A0A0A]'
                }`}
              >
                <span>{presetLabel}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </button>
          );
        })}
      </div>
    </motion.section>
  );
}

interface LandingSectionsProps {
  onStartWrappa: () => void;
  onTryDemo: () => void;
}

export function MarqueeTicker() {
  return (
    <div
      aria-label="WRAPPA supported journeys ticker"
      className="relative my-8 w-full overflow-hidden py-4 sm:my-10"
    >
      <div className="-mx-6 -rotate-[1.2deg] border-y border-[#0A0A0A] bg-[#0A0A0A] py-4 text-[#FFFFFF]">
        <div className="animate-wrappa-marquee flex items-center">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex shrink-0 items-center" aria-hidden={dup === 1}>
              {Array.from({ length: 2 }).map((_, repeatIdx) =>
                MARQUEE_ITEMS.map((label) => (
                  <div
                    key={`${dup}-${repeatIdx}-${label}`}
                    className="flex shrink-0 items-center"
                  >
                    <span className="font-display px-5 text-lg font-bold tracking-[0.04em] uppercase whitespace-nowrap sm:px-7 sm:text-2xl">
                      {label}
                    </span>
                    <span
                      aria-hidden="true"
                      className="font-display text-xl font-bold text-[#D4FF00] sm:text-2xl"
                    >
                      *
                    </span>
                  </div>
                )),
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ComparisonAndFaqSections({
  onStartWrappa,
  onTryDemo,
}: LandingSectionsProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      {/* 2-Column Comparison Split */}
      <motion.section
        id="how-it-works"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        aria-labelledby="comparison-heading"
        className="mx-auto w-full max-w-[1200px] scroll-mt-20 px-5 pt-20 sm:px-6 lg:px-10"
      >
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E5E5E5] pb-4">
          <p className="font-mono-label text-xs font-medium text-[#0A0A0A]">
            HOW WRAPPA WORKS
          </p>
          <span className="font-mono-label text-[11px] text-[#525252]">
            ANY ARTIFACTS → SHAREABLE WRAP
          </span>
        </div>

        <h2
          id="comparison-heading"
          className="headline-tight mb-10 max-w-2xl text-3xl font-bold text-[#0A0A0A] sm:text-5xl"
        >
          Raw journey artifacts in. Proof of work out.
        </h2>

        <div className="grid grid-cols-1 border border-[#0A0A0A] lg:grid-cols-2">
          {/* Left Column: First, gather your proof */}
          <div className="flex flex-col justify-between bg-[#F7F7F5] p-8 sm:p-10 lg:border-r lg:border-[#0A0A0A]">
            <div>
              <span className="font-mono-label inline-block border border-[#0A0A0A] bg-[#D4FF00] px-2.5 py-1 text-[10px] font-medium text-[#0A0A0A]">
                STEP 01 // UNIVERSAL INTAKE
              </span>
              <h3 className="headline-tight mt-6 text-3xl font-bold text-[#0A0A0A] sm:text-4xl">
                Drop what you already have.
              </h3>
              <p className="mt-4 max-w-[44ch] text-[15px] leading-relaxed text-[#525252]">
                Everything parses locally in your browser tab. Combine docs, sprint notes, research
                drafts, Figma handoffs, screenshots, or AI chats into one structured brief.
              </p>

              <ul className="mt-8 space-y-4 border-t border-[#E5E5E5] pt-6">
                {[
                  'Local browser parsing — raw docs, media, and chats stay on your machine',
                  'Multi-artifact intake across Docs & Notes, Design & Media, and AI Chats',
                  'Choose Project Wrap, Year in Review, or Research / School Journey framing',
                  'Pick Slides / Deck, Social Cards, Infographic, or Video Storyboard output',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-3 text-sm text-[#0A0A0A]">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A]">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 border-t border-[#E5E5E5] pt-5">
              <button
                type="button"
                onClick={onStartWrappa}
                className="font-mono-label inline-flex items-center gap-2 text-xs font-medium text-[#0A0A0A] underline-offset-4 hover:underline cursor-pointer"
              >
                <span>START YOUR WRAP</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right Column: Then, export your story */}
          <div className="flex flex-col justify-between border-t border-[#0A0A0A] bg-[#0A0A0A] p-8 text-[#FFFFFF] sm:p-10 lg:border-t-0">
            <div>
              <span className="font-mono-label inline-block bg-[#D4FF00] px-2.5 py-1 text-[10px] font-medium text-[#0A0A0A]">
                STEP 02 // WRAP STUDIO
              </span>
              <h3 className="headline-tight mt-6 text-3xl font-bold text-[#FFFFFF] sm:text-4xl">
                Then, share the story.
              </h3>
              <p className="mt-4 max-w-[44ch] text-[15px] leading-relaxed text-[#A3A3A3]">
                Walk out with a cohesive visual wrap, vertical infographic, animated storyboard
                preview, and a crisp proof-of-work post ready for LinkedIn, X, or portfolios.
              </p>

              <ul className="mt-8 space-y-4 border-t border-[#262626] pt-6">
                {[
                  {
                    title: 'Story Deck PDF + Social PNG Cards',
                    desc: 'Export a crisp multi-page wrappa-story-deck.pdf or 1080 × 1350 PNG prints.',
                  },
                  {
                    title: 'Infographic & Video Storyboard Views',
                    desc: 'Inspect your wrap as a vertical summary or animated beat-by-beat preview.',
                  },
                  {
                    title: 'Ready-to-Copy Standout Post',
                    desc: 'Three to four sharp paragraphs celebrating behind-the-scenes craft — zero hashtags.',
                  },
                  {
                    title: 'Dark / Light / Acid Lime Polarity',
                    desc: 'Cycle #0A0A0A, #FFFFFF, and #D4FF00 cards or edit any line live inside the Studio.',
                  },
                ].map((feature) => (
                  <li key={feature.title} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center bg-[#D4FF00] text-[#0A0A0A]">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-display text-sm font-bold text-[#FFFFFF]">
                        {feature.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#A3A3A3]">
                        {feature.desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 border-t border-[#262626] pt-5">
              <button
                type="button"
                onClick={onTryDemo}
                className="font-mono-label inline-flex items-center gap-2 text-xs font-medium text-[#D4FF00] underline-offset-4 hover:text-[#FFFFFF] hover:underline cursor-pointer"
              >
                <span>INSPECT LIVE DEMO STUDIO</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Bold FAQ Accordion */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        aria-labelledby="faq-heading"
        className="mx-auto w-full max-w-[1200px] px-5 py-20 sm:px-6 lg:px-10 lg:py-24"
      >
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <p className="font-mono-label text-xs font-medium text-[#525252]">
              QUESTIONS & PRIVACY
            </p>
            <h2
              id="faq-heading"
              className="headline-tight mt-3 text-3xl font-bold text-[#0A0A0A] sm:text-4xl"
            >
              Built for people who keep receipts private.
            </h2>
          </div>

          <div className="divide-y divide-[#0A0A0A] border-y border-[#0A0A0A] lg:col-span-8">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-6 py-5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0A0A0A]"
                  >
                    <span className="font-display text-lg font-bold tracking-[-0.02em] text-[#0A0A0A] sm:text-xl">
                      {item.q}
                    </span>
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center border border-[#0A0A0A] transition-colors ${
                        isOpen ? 'bg-[#D4FF00] text-[#0A0A0A]' : 'bg-[#FFFFFF] text-[#0A0A0A]'
                      }`}
                    >
                      <Plus
                        className={`h-4 w-4 transition-transform duration-200 ${
                          isOpen ? 'rotate-45' : 'rotate-0'
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="answer"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="max-w-[62ch] pb-6 text-[15px] leading-relaxed text-[#525252]">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </motion.section>

      {/* High-Impact Closing Finale Band (Full-Bleed Electric Acid Lime #D4FF00) */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        aria-labelledby="closing-cta-heading"
        className="w-full border-t border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A]"
      >
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-8 px-5 py-16 sm:px-6 lg:flex-row lg:items-end lg:px-10 lg:py-24">
          <div className="max-w-3xl">
            <p className="font-mono-label mb-4 inline-block bg-[#0A0A0A] px-2.5 py-1 text-[10.5px] font-medium text-[#D4FF00]">
              ANY JOURNEY // LOCAL-FIRST SYNTHESIS
            </p>
            <h2
              id="closing-cta-heading"
              className="headline-tight text-4xl font-bold uppercase text-[#0A0A0A] sm:text-6xl lg:text-[72px]"
            >
              2026 HAS YOUR NAME ON IT.
            </h2>
          </div>

          <button
            type="button"
            onClick={onStartWrappa}
            className="btn-tactile inline-flex items-center gap-2.5 border border-[#0A0A0A] bg-[#FFFFFF] px-7 py-4 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#F7F7F5] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
          >
            <span>START MY WRAP</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </motion.section>

      {/* Minimal Carbon Black Footer */}
      <footer className="w-full border-t border-[#262626] bg-[#0A0A0A] text-[#FFFFFF]">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-5 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-10">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-display text-base font-bold tracking-[-0.04em] text-[#FFFFFF]">
              WRAPPA
            </span>
            <span className="text-[#525252]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-label text-[10px] text-[#A3A3A3]">
              UNIVERSAL JOURNEY-TO-WRAP STUDIO
            </span>
          </div>

          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onStartWrappa}
              className="font-mono-label text-[10px] text-[#A3A3A3] transition-colors hover:text-[#D4FF00] cursor-pointer whitespace-nowrap"
            >
              START YOUR WRAP
            </button>
            <button
              type="button"
              onClick={onTryDemo}
              className="font-mono-label text-[10px] text-[#A3A3A3] transition-colors hover:text-[#D4FF00] cursor-pointer whitespace-nowrap"
            >
              DEMO STUDIO
            </button>
            <span className="font-mono-label text-[10px] text-[#737373] whitespace-nowrap">
              © 2026 WRAPPA
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
