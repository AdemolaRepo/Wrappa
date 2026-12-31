import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';

interface WrappaLoaderProps {
  surface?: 'auto' | 'light' | 'dark';
  messages?: string[];
  intervalMs?: number;
  compact?: boolean;
  caption?: string;
  className?: string;
}

export function WrappaLoader({
  surface = 'auto',
  messages,
  intervalMs = 1750,
  compact = false,
  caption,
  className = '',
}: WrappaLoaderProps) {
  const { isDark: themeIsDark } = useTheme();
  const { t } = useLanguage();
  const resolvedSurface: 'light' | 'dark' =
    surface === 'auto' ? (themeIsDark ? 'dark' : 'light') : surface;

  const activeMessages =
    messages && messages.length > 0 ? messages : t.loader.synthesisMessages;

  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    setMessageIndex(0);
    if (activeMessages.length <= 1) return;
    const id = window.setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % activeMessages.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [activeMessages, intervalMs]);

  const isDark = resolvedSurface === 'dark';
  const activeMessage = activeMessages[messageIndex] ?? activeMessages[0];

  const surfaceClasses = isDark
    ? 'bg-[#0A0A0A] text-[#F7F7F5] border-[#262626]'
    : 'bg-[#F7F7F5] text-[#0A0A0A] border-[#E5E5E5]';

  const badgeFrameClasses = isDark
    ? 'border-[#262626] bg-[#141414]'
    : 'border-[#0A0A0A] bg-[#FFFFFF]';

  const statusTextClasses = isDark ? 'text-[#D4FF00]' : 'text-[#0A0A0A]';
  const captionTextClasses = isDark ? 'text-[#A3A3A3]' : 'text-[#525252]';

  return (
    <div
      role="status"
      aria-live="polite"
      data-wrappa-loader={resolvedSurface}
      className={`flex flex-col items-center justify-center border text-center transition-colors duration-150 ${surfaceClasses} ${
        compact ? 'px-5 py-6' : 'px-6 py-9 sm:px-8 sm:py-10'
      } ${className}`}
    >
      {/* Animated Diagonal Fold Emblem with Electric Acid Lime Pulse Glow */}
      <div className="relative flex items-center justify-center">
        <div
          className={`animate-wrappa-glow relative flex items-center justify-center border ${badgeFrameClasses} ${
            compact ? 'h-14 w-14 p-2.5' : 'h-20 w-20 p-3'
          }`}
        >
          <img
            src={isDark ? '/wrappa-icon-dark.png' : '/wrappa-icon.png'}
            alt="WRAPPA loading"
            draggable={false}
            className={`animate-wrappa-breathe h-full w-full object-contain ${
              isDark ? '' : 'mix-blend-multiply'
            }`}
          />
        </div>
      </div>

      {/* Rotating JetBrains Mono Status Line */}
      <div
        className={`relative flex h-6 items-center justify-center overflow-hidden ${
          compact ? 'mt-4' : 'mt-6'
        }`}
      >
        <AnimatePresence mode="wait">
          <motion.p
            key={activeMessage}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`inline-flex items-center gap-2 font-mono-label text-[11px] font-medium sm:text-xs ${statusTextClasses}`}
          >
            <span>{activeMessage}</span>
            <span
              className={`animate-wrappa-cursor inline-block h-3 w-1.5 ${
                isDark ? 'bg-[#D4FF00]' : 'bg-[#0A0A0A]'
              }`}
              aria-hidden="true"
            />
          </motion.p>
        </AnimatePresence>
      </div>

      {caption && (
        <p className={`mt-1.5 font-mono-label text-[10px] ${captionTextClasses}`}>
          {caption}
        </p>
      )}
    </div>
  );
}
