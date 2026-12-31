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
import { useLanguage } from '../contexts/LanguageContext';
import type { AudiencePresetId } from '../types/quietwrapped';
import { WrappaLogo } from './WrappaLogo';

interface BuiltForStripProps {
  activePreset: AudiencePresetId | null;
  onSelectAudience: (preset: AudiencePresetId) => void;
}

const AUDIENCE_ICONS: Array<{ id: AudiencePresetId; Icon: typeof Briefcase }> = [
  { id: 'builder', Icon: Code2 },
  { id: 'pm', Icon: Briefcase },
  { id: 'designer', Icon: Layers },
  { id: 'researcher', Icon: BookOpen },
];

export function BuiltForStrip({ activePreset, onSelectAudience }: BuiltForStripProps) {
  const { t } = useLanguage();

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      aria-labelledby="built-for-heading"
      className="mx-auto w-full max-w-[1200px] px-5 pt-6 pb-8 sm:px-6 lg:px-10"
    >
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E5E5E5] pb-3 dark:border-[#262626]">
        <h2
          id="built-for-heading"
          className="font-mono-label text-xs font-medium text-[#0A0A0A] dark:text-[#F7F7F5]"
        >
          {t.builtFor.heading}
        </h2>
        <span className="font-mono-label text-[11px] text-[#525252] dark:text-[#A3A3A3]">
          {t.builtFor.sublabel}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {AUDIENCE_ICONS.map(({ id, Icon }) => {
          const card = t.builtFor.cards[id];
          const isSelected = activePreset === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectAudience(id)}
              aria-pressed={isSelected}
              className={`group flex flex-col justify-between border p-6 text-left transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00] ${
                isSelected
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF] shadow-[4px_4px_0px_#D4FF00] dark:border-[#D4FF00] dark:bg-[#141414] dark:text-[#F7F7F5]'
                  : 'border-[#0A0A0A] bg-[#FFFFFF] text-[#0A0A0A] hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_#0A0A0A] dark:border-[#262626] dark:bg-[#141414] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:shadow-[4px_4px_0px_#D4FF00]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`font-mono-label px-2 py-0.5 text-[10px] font-medium ${
                      isSelected
                        ? 'bg-[#D4FF00] text-[#0A0A0A]'
                        : 'border border-[#0A0A0A] bg-[#F7F7F5] text-[#0A0A0A] group-hover:bg-[#D4FF00] dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:group-hover:border-[#D4FF00] dark:group-hover:bg-[#D4FF00] dark:group-hover:text-[#0A0A0A]'
                    }`}
                  >
                    {card.tag}
                  </span>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isSelected ? 'text-[#D4FF00]' : 'text-[#0A0A0A] dark:text-[#F7F7F5]'
                    }`}
                    aria-hidden="true"
                  />
                </div>

                <h3 className="font-display mt-5 text-xl font-bold tracking-[-0.03em]">
                  {card.title}
                </h3>

                <p
                  className={`mt-2.5 text-sm leading-relaxed ${
                    isSelected ? 'text-[#D4D4D4]' : 'text-[#525252] dark:text-[#A3A3A3]'
                  }`}
                >
                  {card.copy}
                </p>
              </div>

              <div
                className={`mt-6 flex items-center justify-between border-t pt-3.5 font-mono-label text-[10px] font-medium ${
                  isSelected
                    ? 'border-[#262626] text-[#D4FF00]'
                    : 'border-[#E5E5E5] text-[#0A0A0A] dark:border-[#262626] dark:text-[#F7F7F5]'
                }`}
              >
                <span>{card.presetLabel}</span>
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
  const { t } = useLanguage();

  return (
    <div
      aria-label="WRAPPA supported journeys ticker"
      className="relative my-8 w-full overflow-hidden py-4 sm:my-10"
    >
      <div className="-mx-6 -rotate-[1.2deg] border-y border-[#0A0A0A] bg-[#0A0A0A] py-4 text-[#FFFFFF] dark:border-[#262626] dark:bg-[#141414]">
        <div className="animate-wrappa-marquee flex items-center">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex shrink-0 items-center" aria-hidden={dup === 1}>
              {Array.from({ length: 2 }).map((_, repeatIdx) =>
                t.marquee.map((label) => (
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
  const { t } = useLanguage();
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
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E5E5E5] pb-4 dark:border-[#262626]">
          <p className="font-mono-label text-xs font-medium text-[#0A0A0A] dark:text-[#F7F7F5]">
            {t.landing.howItWorksEyebrow}
          </p>
          <span className="font-mono-label text-[11px] text-[#525252] dark:text-[#A3A3A3]">
            {t.landing.howItWorksSub}
          </span>
        </div>

        <h2
          id="comparison-heading"
          className="headline-tight mb-10 max-w-2xl text-3xl font-bold text-[#0A0A0A] dark:text-[#F7F7F5] sm:text-5xl"
        >
          {t.landing.howItWorksHeadline}
        </h2>

        <div className="grid grid-cols-1 border border-[#0A0A0A] dark:border-[#262626] lg:grid-cols-2">
          {/* Left Column: First, gather your proof */}
          <div className="flex flex-col justify-between bg-[#F7F7F5] p-8 dark:bg-[#141414] sm:p-10 lg:border-r lg:border-[#0A0A0A] dark:lg:border-[#262626]">
            <div>
              <span className="font-mono-label inline-block border border-[#0A0A0A] bg-[#D4FF00] px-2.5 py-1 text-[10px] font-medium text-[#0A0A0A] dark:border-[#D4FF00]">
                {t.landing.step01Badge}
              </span>
              <h3 className="headline-tight mt-6 text-3xl font-bold text-[#0A0A0A] dark:text-[#F7F7F5] sm:text-4xl">
                {t.landing.step01Title}
              </h3>
              <p className="mt-4 max-w-[44ch] text-[15px] leading-relaxed text-[#525252] dark:text-[#A3A3A3]">
                {t.landing.step01Body}
              </p>

              <ul className="mt-8 space-y-4 border-t border-[#E5E5E5] pt-6 dark:border-[#262626]">
                {t.landing.step01Bullets.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-3 text-sm text-[#0A0A0A] dark:text-[#F7F7F5]"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A] dark:border-[#D4FF00]">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 border-t border-[#E5E5E5] pt-5 dark:border-[#262626]">
              <button
                type="button"
                onClick={onStartWrappa}
                className="font-mono-label inline-flex items-center gap-2 text-xs font-medium text-[#0A0A0A] underline-offset-4 hover:underline dark:text-[#D4FF00] cursor-pointer"
              >
                <span>{t.nav.startWrap}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right Column: Then, export your story */}
          <div className="flex flex-col justify-between border-t border-[#0A0A0A] bg-[#0A0A0A] p-8 text-[#FFFFFF] dark:border-[#262626] dark:bg-[#0A0A0A] sm:p-10 lg:border-t-0">
            <div>
              <span className="font-mono-label inline-block bg-[#D4FF00] px-2.5 py-1 text-[10px] font-medium text-[#0A0A0A]">
                {t.landing.step02Badge}
              </span>
              <h3 className="headline-tight mt-6 text-3xl font-bold text-[#FFFFFF] sm:text-4xl">
                {t.landing.step02Title}
              </h3>
              <p className="mt-4 max-w-[44ch] text-[15px] leading-relaxed text-[#A3A3A3]">
                {t.landing.step02Body}
              </p>

              <ul className="mt-8 space-y-4 border-t border-[#262626] pt-6">
                {t.landing.step02Features.map((feature) => (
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
                <span>{t.landing.inspectDemo}</span>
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
            <p className="font-mono-label text-xs font-medium text-[#525252] dark:text-[#A3A3A3]">
              {t.landing.faqEyebrow}
            </p>
            <h2
              id="faq-heading"
              className="headline-tight mt-3 text-3xl font-bold text-[#0A0A0A] dark:text-[#F7F7F5] sm:text-4xl"
            >
              {t.landing.faqHeadline}
            </h2>
          </div>

          <div className="divide-y divide-[#0A0A0A] border-y border-[#0A0A0A] dark:divide-[#262626] dark:border-[#262626] lg:col-span-8">
            {t.landing.faqItems.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-6 py-5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
                  >
                    <span className="font-display text-lg font-bold tracking-[-0.02em] text-[#0A0A0A] dark:text-[#F7F7F5] sm:text-xl">
                      {item.q}
                    </span>
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center border transition-colors ${
                        isOpen
                          ? 'border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A] dark:border-[#D4FF00]'
                          : 'border-[#0A0A0A] bg-[#FFFFFF] text-[#0A0A0A] dark:border-[#262626] dark:bg-[#141414] dark:text-[#F7F7F5]'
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
                        <p className="max-w-[62ch] pb-6 text-[15px] leading-relaxed text-[#525252] dark:text-[#A3A3A3]">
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
        className="w-full border-t border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A] dark:border-[#262626]"
      >
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-8 px-5 py-16 sm:px-6 lg:flex-row lg:items-end lg:px-10 lg:py-24">
          <div className="max-w-3xl">
            <p className="font-mono-label mb-4 inline-block bg-[#0A0A0A] px-2.5 py-1 text-[10.5px] font-medium text-[#D4FF00]">
              {t.landing.closingBadge}
            </p>
            <h2
              id="closing-cta-heading"
              className="headline-tight text-4xl font-bold uppercase text-[#0A0A0A] sm:text-6xl lg:text-[72px]"
            >
              {t.landing.closingHeadline}
            </h2>
          </div>

          <button
            type="button"
            onClick={onStartWrappa}
            className="btn-tactile inline-flex items-center gap-2.5 border border-[#0A0A0A] bg-[#FFFFFF] px-7 py-4 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#F7F7F5] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
          >
            <span>{t.landing.closingCta}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </motion.section>

      {/* Minimal Carbon Black Footer */}
      <footer className="w-full border-t border-[#262626] bg-[#0A0A0A] text-[#FFFFFF]">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-5 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-10">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <WrappaLogo surface="dark" size="sm" />
            <span className="text-[#525252]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-label text-[10px] text-[#A3A3A3]">
              {t.landing.footerTagline}
            </span>
          </div>

          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onStartWrappa}
              className="font-mono-label text-[10px] text-[#A3A3A3] transition-colors hover:text-[#D4FF00] cursor-pointer whitespace-nowrap"
            >
              {t.nav.startWrap}
            </button>
            <button
              type="button"
              onClick={onTryDemo}
              className="font-mono-label text-[10px] text-[#A3A3A3] transition-colors hover:text-[#D4FF00] cursor-pointer whitespace-nowrap"
            >
              {t.landing.footerDemo}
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
