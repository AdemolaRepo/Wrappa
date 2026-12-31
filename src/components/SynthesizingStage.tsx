import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, RotateCcw } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import type { ComputedMetrics, RecapScope } from '../types/quietwrapped';
import { WrappaLoader } from './WrappaLoader';

interface SynthesizingStageProps {
  metrics: ComputedMetrics | null;
  scope: RecapScope;
  projectQuery: string;
  error: string | null;
  onRetry: () => void;
  onBackToIntake: () => void;
  onTryDemo: () => void;
}

export function SynthesizingStage({
  metrics,
  scope,
  projectQuery,
  error,
  onRetry,
  onBackToIntake,
  onTryDemo,
}: SynthesizingStageProps) {
  const { t } = useLanguage();
  const [tickerIdx, setTickerIdx] = useState(0);

  const tickerMessages = t.loader.synthesisMessages;

  useEffect(() => {
    if (error) return;
    setTickerIdx(0);
    const id = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % tickerMessages.length);
    }, 1800);
    return () => window.clearInterval(id);
  }, [error, tickerMessages]);

  const scopeHeading =
    scope === 'project' && projectQuery.trim()
      ? `${t.intake.scopes.project}: ${projectQuery.trim().toUpperCase()}`
      : scope === 'research'
        ? projectQuery.trim()
          ? `${t.intake.scopes.research}: ${projectQuery.trim().toUpperCase()}`
          : t.intake.scopes.research
        : t.intake.scopes.full_year;

  return (
    <main className="bg-archive-dots mx-auto flex min-h-[calc(100vh-4rem)] w-full flex-col justify-center px-5 py-16 sm:px-6 lg:px-10">
      <div className="mx-auto w-full max-w-[740px] border border-[#0A0A0A] bg-[#FFFFFF] p-8 shadow-[6px_6px_0px_#0A0A0A] transition-colors duration-150 dark:border-[#262626] dark:bg-[#141414] dark:shadow-[6px_6px_0px_#D4FF00] sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E5] pb-4 dark:border-[#262626]">
          <span className="inline-flex items-center gap-2 font-mono-label text-[11px] font-medium text-[#0A0A0A] dark:text-[#F7F7F5]">
            <span
              className={`inline-block border border-[#0A0A0A] px-2 py-0.5 text-[10px] dark:border-[#262626] ${
                error
                  ? 'bg-[#0A0A0A] text-[#FFFFFF] dark:bg-[#262626] dark:text-[#F7F7F5]'
                  : 'bg-[#D4FF00] text-[#0A0A0A] dark:border-[#D4FF00]'
              }`}
            >
              {error ? t.loader.stageTagInterrupted : t.loader.stageTagWrapping}
            </span>
            <span className="text-[#525252] dark:text-[#A3A3A3]">{t.loader.stageNumber}</span>
          </span>
          <span className="font-mono-label text-[11px] text-[#0A0A0A] dark:text-[#F7F7F5]">
            {scopeHeading}
          </span>
        </div>

        <h1 className="headline-tight mt-8 text-3xl font-bold text-[#0A0A0A] dark:text-[#F7F7F5] sm:text-5xl">
          {error ? t.loader.headingError : t.loader.headingActive}
        </h1>

        <p className="mt-4 max-w-[54ch] text-[15px] leading-relaxed text-[#525252] dark:text-[#A3A3A3]">
          {error ? error : t.loader.subcopyActive}
        </p>

        {!error && (
          <WrappaLoader
            surface="auto"
            messages={t.loader.synthesisMessages}
            caption={t.loader.synthesisCaption}
            className="mt-7"
          />
        )}

        {/* Pipeline Step Ledger */}
        <ol className="mt-8 divide-y divide-[#E5E5E5] border-t border-b border-[#E5E5E5] dark:divide-[#262626] dark:border-[#262626]">
          <li className="flex items-center justify-between gap-4 py-3.5">
            <span className="inline-flex items-center gap-2.5 font-mono-label text-[11px] text-[#0A0A0A] dark:text-[#F7F7F5]">
              <span className="flex h-4 w-4 items-center justify-center border border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A] dark:border-[#D4FF00]">
                <Check className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
              <span>{t.loader.step1}</span>
            </span>
            <span className="font-mono-label text-[11px] text-[#525252] dark:text-[#A3A3A3]">
              {metrics ? `${metrics.total_threads} ${t.loader.itemsSuffix}` : t.loader.done}
            </span>
          </li>
          <li className="flex items-center justify-between gap-4 py-3.5">
            <span className="inline-flex items-center gap-2.5 font-mono-label text-[11px] text-[#0A0A0A] dark:text-[#F7F7F5]">
              <span className="flex h-4 w-4 items-center justify-center border border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A] dark:border-[#D4FF00]">
                <Check className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
              <span>{t.loader.step2}</span>
            </span>
            <span className="font-mono-label text-[11px] text-[#525252] dark:text-[#A3A3A3]">
              {metrics
                ? `~${metrics.estimated_tokens.toLocaleString()} ${t.intake.tokensSuffix}`
                : t.loader.done}
            </span>
          </li>
          <li className="flex items-center justify-between gap-4 py-3.5">
            <span className="font-mono-label text-[11px] text-[#0A0A0A] dark:text-[#F7F7F5]">
              {t.loader.step3}
            </span>
            <span className="font-mono-label text-[11px] font-medium text-[#0A0A0A] dark:text-[#D4FF00]">
              {error ? t.loader.failed : tickerMessages[tickerIdx]?.replace(/^\/\/\s*/, '')}
            </span>
          </li>
        </ol>

        {!error ? (
          <div className="mt-8 flex items-center justify-between gap-6">
            <div
              className="relative h-2.5 flex-1 overflow-hidden border border-[#0A0A0A] bg-[#F7F7F5] dark:border-[#262626] dark:bg-[#0A0A0A]"
              role="progressbar"
              aria-label="Synthesizing WRAPPA story"
            >
              <motion.div
                className="h-full w-2/5 bg-[#D4FF00]"
                initial={{ x: '-100%' }}
                animate={{ x: '260%' }}
                transition={{
                  repeat: Infinity,
                  duration: 1.5,
                  ease: 'easeInOut',
                }}
              />
            </div>

            <button
              type="button"
              onClick={onBackToIntake}
              className="font-mono-label text-[11px] text-[#525252] underline-offset-4 hover:text-[#0A0A0A] hover:underline dark:text-[#A3A3A3] dark:hover:text-[#F7F7F5] cursor-pointer whitespace-nowrap"
            >
              {t.loader.cancel}
            </button>
          </div>
        ) : (
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onRetry}
              className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#D4FF00] px-5 py-3 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#C6F000] dark:border-[#D4FF00] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.loader.retry}</span>
            </button>

            <button
              type="button"
              onClick={onBackToIntake}
              className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#FFFFFF] px-5 py-3 font-mono-label text-xs text-[#0A0A0A] hover:bg-[#F7F7F5] dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.loader.backToWorkbench}</span>
            </button>

            <button
              type="button"
              onClick={onTryDemo}
              className="ml-auto font-mono-label text-[11px] text-[#525252] underline underline-offset-4 hover:text-[#0A0A0A] dark:text-[#A3A3A3] dark:hover:text-[#D4FF00] cursor-pointer whitespace-nowrap"
            >
              {t.loader.openDemo}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
