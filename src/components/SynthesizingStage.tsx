import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, RotateCcw } from 'lucide-react';
import type { ComputedMetrics, RecapScope } from '../types/quietwrapped';

const REVEAL_TICKER = [
  'MAPPING JOURNEY MILESTONES',
  'RANKING HIGH-SIGNAL ARTIFACTS',
  'TYPESETTING WRAP STORY DECK',
  'COMPOSING STANDOUT POST',
];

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
  const [tickerIdx, setTickerIdx] = useState(0);

  useEffect(() => {
    if (error) return;
    const id = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % REVEAL_TICKER.length);
    }, 1800);
    return () => window.clearInterval(id);
  }, [error]);

  const scopeHeading =
    scope === 'project' && projectQuery.trim()
      ? `PROJECT WRAP: ${projectQuery.trim().toUpperCase()}`
      : scope === 'research'
        ? projectQuery.trim()
          ? `RESEARCH: ${projectQuery.trim().toUpperCase()}`
          : 'RESEARCH / SCHOOL JOURNEY'
        : 'YEAR IN REVIEW';

  return (
    <main className="bg-archive-dots mx-auto flex min-h-[calc(100vh-4rem)] w-full flex-col justify-center px-5 py-16 sm:px-6 lg:px-10">
      <div className="mx-auto w-full max-w-[740px] border border-[#0A0A0A] bg-[#FFFFFF] p-8 shadow-[6px_6px_0px_#0A0A0A] sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E5] pb-4">
          <span className="inline-flex items-center gap-2 font-mono-label text-[11px] font-medium text-[#0A0A0A]">
            <span
              className={`inline-block border border-[#0A0A0A] px-2 py-0.5 text-[10px] ${
                error
                  ? 'bg-[#0A0A0A] text-[#FFFFFF]'
                  : 'bg-[#D4FF00] text-[#0A0A0A]'
              }`}
            >
              {error ? 'INTERRUPTED' : 'WRAPPING STORY'}
            </span>
            <span className="text-[#525252]">STAGE 02 // WRAPPA</span>
          </span>
          <span className="font-mono-label text-[11px] text-[#0A0A0A]">{scopeHeading}</span>
        </div>

        <h1 className="headline-tight mt-8 text-3xl font-bold text-[#0A0A0A] sm:text-5xl">
          {error ? 'Unable to synthesize right now.' : 'Wrapping your proof of work.'}
        </h1>

        <p className="mt-4 max-w-[54ch] text-[15px] leading-relaxed text-[#525252]">
          {error
            ? error
            : 'Condensed summaries from your uploaded artifacts are being distilled into a 6-card story wrap, infographic view, and ready-to-share post.'}
        </p>

        {/* Pipeline Step Ledger */}
        <ol className="mt-8 divide-y divide-[#E5E5E5] border-t border-b border-[#E5E5E5]">
          <li className="flex items-center justify-between gap-4 py-3.5">
            <span className="inline-flex items-center gap-2.5 font-mono-label text-[11px] text-[#0A0A0A]">
              <span className="flex h-4 w-4 items-center justify-center border border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A]">
                <Check className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
              <span>01. LOCAL ARTIFACT PARSING & NOISE FILTER</span>
            </span>
            <span className="font-mono-label text-[11px] text-[#525252]">
              {metrics ? `${metrics.total_threads} ITEMS` : 'DONE'}
            </span>
          </li>
          <li className="flex items-center justify-between gap-4 py-3.5">
            <span className="inline-flex items-center gap-2.5 font-mono-label text-[11px] text-[#0A0A0A]">
              <span className="flex h-4 w-4 items-center justify-center border border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A]">
                <Check className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
              <span>02. DEPTH RANKING & TOKEN BUDGET</span>
            </span>
            <span className="font-mono-label text-[11px] text-[#525252]">
              {metrics ? `~${metrics.estimated_tokens.toLocaleString()} TOKENS` : 'DONE'}
            </span>
          </li>
          <li className="flex items-center justify-between gap-4 py-3.5">
            <span className="font-mono-label text-[11px] text-[#0A0A0A]">
              03. EDITORIAL SYNTHESIS (ZERO RETENTION)
            </span>
            <span className="font-mono-label text-[11px] font-medium text-[#0A0A0A]">
              {error ? 'FAILED' : REVEAL_TICKER[tickerIdx]}
            </span>
          </li>
        </ol>

        {!error ? (
          <div className="mt-8 flex items-center justify-between gap-6">
            <div
              className="relative h-2.5 flex-1 overflow-hidden border border-[#0A0A0A] bg-[#F7F7F5]"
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
              className="font-mono-label text-[11px] text-[#525252] underline-offset-4 hover:text-[#0A0A0A] hover:underline cursor-pointer whitespace-nowrap"
            >
              CANCEL
            </button>
          </div>
        ) : (
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onRetry}
              className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#D4FF00] px-5 py-3 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#C6F000] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>RETRY SYNTHESIS</span>
            </button>

            <button
              type="button"
              onClick={onBackToIntake}
              className="btn-tactile inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#FFFFFF] px-5 py-3 font-mono-label text-xs text-[#0A0A0A] hover:bg-[#F7F7F5] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>BACK TO WORKBENCH</span>
            </button>

            <button
              type="button"
              onClick={onTryDemo}
              className="ml-auto font-mono-label text-[11px] text-[#525252] underline underline-offset-4 hover:text-[#0A0A0A] cursor-pointer whitespace-nowrap"
            >
              OPEN DEMO STUDIO
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
