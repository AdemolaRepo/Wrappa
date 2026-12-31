import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLanguage } from '../contexts/LanguageContext';
import { WrappaLogo } from './WrappaLogo';

interface PreviewSlide {
  id: string;
  index: string;
  eyebrow: string;
  stat: string;
  headline: string;
  body: string;
  footer: string;
  bgClass: string;
  textClass: string;
  mutedClass: string;
  borderClass: string;
  ruleClass: string;
}

const PREVIEW_CARDS: PreviewSlide[] = [
  {
    id: 'preview-pm',
    index: '01 / 04',
    eyebrow: 'PROJECT WRAP // PM',
    stat: '14 WK',
    headline: 'PRD To Shipped MVP',
    body: 'Thirty-eight sprint notes, launch checklists, and user interviews distilled into one executive proof-of-work deck.',
    footer: 'DOCS + NOTES · STORY DECK',
    bgClass: 'bg-[#0A0A0A]',
    textClass: 'text-[#FFFFFF]',
    mutedClass: 'text-[#A3A3A3]',
    borderClass: 'border-[#262626]',
    ruleClass: 'bg-[#D4FF00]',
  },
  {
    id: 'preview-design',
    index: '02 / 04',
    eyebrow: 'DESIGN HANDOFF WRAP',
    stat: '64',
    headline: '64 Visual Iterations',
    body: 'From rough wireframes to final Figma component specs — every design decision framed as a shareable case study.',
    footer: 'FIGMA + SCREENSHOTS · SOCIAL CARDS',
    bgClass: 'bg-[#D4FF00]',
    textClass: 'text-[#0A0A0A]',
    mutedClass: 'text-[#0A0A0A]/75',
    borderClass: 'border-[#0A0A0A]/25',
    ruleClass: 'bg-[#0A0A0A]',
  },
  {
    id: 'preview-research',
    index: '03 / 04',
    eyebrow: 'RESEARCH JOURNEY',
    stat: '9 MO',
    headline: 'Thesis To Defense',
    body: 'Supervisor feedback, reading logs, and draft revisions mapped into a clean narrative of how your findings evolved.',
    footer: 'NOTES + PDFS · INFOGRAPHIC',
    bgClass: 'bg-[#FFFFFF]',
    textClass: 'text-[#0A0A0A]',
    mutedClass: 'text-[#525252]',
    borderClass: 'border-[#E5E5E5]',
    ruleClass: 'bg-[#0A0A0A]',
  },
  {
    id: 'preview-builder',
    index: '04 / 04',
    eyebrow: 'BUILDER PROOF OF WORK',
    stat: '312',
    headline: '312 Deep Work Hours',
    body: 'Private ChatGPT, Claude, and Gemini working threads turned into sharp proof of what you built behind the scenes.',
    footer: 'AI CHATS + CODE NOTES · WRAPPA',
    bgClass: 'bg-[#0A0A0A]',
    textClass: 'text-[#FFFFFF]',
    mutedClass: 'text-[#A3A3A3]',
    borderClass: 'border-[#262626]',
    ruleClass: 'bg-[#D4FF00]',
  },
];

export function HeroPreviewDeck() {
  const { t } = useLanguage();
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % PREVIEW_CARDS.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const card = PREVIEW_CARDS[activeIdx];

  return (
    <div
      className="relative mx-auto w-full max-w-[360px] pt-4 pb-2 sm:max-w-[390px]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Floating Electric Acid Lime sticker badge */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9, rotate: -6 }}
        animate={{ opacity: 1, scale: 1, rotate: -4 }}
        transition={{ duration: 0.45, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -top-1 right-0 z-20 border border-[#0A0A0A] bg-[#D4FF00] px-3 py-1.5 font-mono-label text-[10px] font-medium text-[#0A0A0A] shadow-[3px_3px_0px_#0A0A0A] dark:border-[#0A0A0A] dark:shadow-[3px_3px_0px_#262626] sm:-right-3"
      >
        {t.hero.proofBadge}
      </motion.div>

      {/* Stacked card backdrop frames */}
      <div className="relative sm:rotate-[2deg]">
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-3 translate-y-3 border border-[#0A0A0A] bg-[#D4FF00] dark:border-[#D4FF00]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-1.5 translate-y-1.5 border border-[#0A0A0A] bg-[#FFFFFF] dark:border-[#262626] dark:bg-[#141414]"
        />

        {/* Cycling interactive story card */}
        <div className="relative overflow-hidden border border-[#0A0A0A] bg-[#0A0A0A] shadow-[8px_8px_0px_#0A0A0A] dark:border-[#262626] dark:shadow-[8px_8px_0px_#262626]">
          <AnimatePresence mode="wait">
            <motion.div
              key={card.id}
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className={`flex aspect-[4/5] w-full flex-col justify-between p-7 sm:p-8 ${card.bgClass} ${card.textClass}`}
            >
              {/* Top Meta */}
              <div
                className={`flex items-center justify-between gap-3 border-b pb-3 ${card.borderClass}`}
              >
                <span className={`font-mono-label text-[10px] ${card.mutedClass}`}>
                  {card.index}
                </span>
                <span className={`font-mono-label text-[10px] ${card.mutedClass}`}>
                  WRAPPA STORY DECK
                </span>
              </div>

              {/* Center Editorial Content */}
              <div className="my-auto py-4">
                <p className={`font-mono-label mb-3 text-[10px] ${card.mutedClass}`}>
                  {card.eyebrow}
                </p>

                <p className="font-display mb-3 text-6xl font-bold tracking-[-0.04em] leading-[0.88] tabular-nums sm:text-7xl">
                  {card.stat}
                </p>

                <h2 className="headline-tight text-2xl font-bold sm:text-3xl">
                  {card.headline}
                </h2>

                <div className={`my-5 h-0.5 w-10 ${card.ruleClass}`} />

                <p className="text-sm leading-relaxed opacity-90">{card.body}</p>
              </div>

              {/* Bottom Archival Footer */}
              <div
                className={`flex items-center justify-between gap-3 border-t pt-3 ${card.borderClass}`}
              >
                <span className={`font-mono-label truncate text-[9.5px] ${card.mutedClass}`}>
                  {card.footer}
                </span>
                <WrappaLogo
                  surface={
                    card.bgClass.includes('#0A0A0A')
                      ? 'dark'
                      : card.bgClass.includes('#D4FF00')
                        ? 'accent'
                        : 'light'
                  }
                  size="xs"
                  subtle
                />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Deck progress controls */}
      <div className="mt-7 flex items-center justify-between gap-4 px-1">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Hero preview wraps">
          {PREVIEW_CARDS.map((item, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Preview wrap ${idx + 1}: ${item.headline}`}
                onClick={() => setActiveIdx(idx)}
                className={`h-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00] ${
                  active
                    ? 'w-8 bg-[#0A0A0A] dark:bg-[#D4FF00]'
                    : 'w-2.5 bg-[#D4D4D4] hover:bg-[#525252] dark:bg-[#262626] dark:hover:bg-[#A3A3A3]'
                }`}
              />
            );
          })}
        </div>
        <span className="font-mono-label text-[10px] text-[#525252] dark:text-[#A3A3A3]">
          {isPaused ? t.hero.pausedOnHover : t.hero.autoCycling}
        </span>
      </div>
    </div>
  );
}
