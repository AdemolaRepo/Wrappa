import type { QuietWrappedSlide } from '../types/quietwrapped';
import { WrappaLogo } from './WrappaLogo';

interface SlideCardProps {
  slide: QuietWrappedSlide;
  scopeLabel: string;
  size?: 'stage' | 'thumb';
  selected?: boolean;
  onClick?: () => void;
}

export function SlideCard({
  slide,
  scopeLabel,
  size = 'stage',
  selected = false,
  onClick,
}: SlideCardProps) {
  const isDark = slide.polarity === 'dark';
  const isAccent = slide.polarity === 'accent';
  const isStage = size === 'stage';
  const hasImage = Boolean(slide.image_url);

  const containerColors = isDark
    ? 'bg-[#0A0A0A] text-[#FFFFFF] border-[#262626]'
    : isAccent
      ? 'bg-[#D4FF00] text-[#0A0A0A] border-[#0A0A0A]'
      : 'bg-[#FFFFFF] text-[#0A0A0A] border-[#E5E5E5]';

  const mutedColor = isDark
    ? 'text-[#A3A3A3]'
    : isAccent
      ? 'text-[#0A0A0A]/75'
      : 'text-[#525252]';

  const bodyColor = isDark
    ? 'text-[#E5E5E5]'
    : isAccent
      ? 'text-[#0A0A0A]'
      : 'text-[#262626]';

  const hairlineColor = isDark
    ? 'border-[#262626]'
    : isAccent
      ? 'border-[#0A0A0A]/25'
      : 'border-[#E5E5E5]';

  const frameBorder = isDark
    ? 'border-[#262626] bg-[#141414]'
    : 'border-[#0A0A0A] bg-[#F7F7F5]';

  const frameBar = isDark
    ? 'border-[#262626] bg-[#141414] text-[#A3A3A3]'
    : isAccent
      ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#D4FF00]'
      : 'border-[#0A0A0A] bg-[#FFFFFF] text-[#0A0A0A]';

  const ruleBg = isDark ? 'bg-[#D4FF00]' : 'bg-[#0A0A0A]';

  const content = (
    <div
      data-polarity={slide.polarity}
      data-slide-type={slide.type}
      data-has-image={hasImage ? 'true' : 'false'}
      className={`flex aspect-[4/5] w-full flex-col justify-between overflow-hidden border text-left transition-colors duration-150 ${containerColors} ${
        isStage ? (hasImage ? 'p-6 sm:p-8' : 'p-7 sm:p-10') : 'p-5'
      } ${
        !isStage && selected
          ? 'outline-2 outline-offset-4 outline-[#0A0A0A] dark:outline-[#D4FF00]'
          : !isStage
            ? 'hover:border-[#0A0A0A] dark:hover:border-[#D4FF00]'
            : ''
      }`}
    >
      {/* Top Meta Bar */}
      <div
        className={`flex items-center justify-between gap-3 border-b pb-3 ${hairlineColor}`}
      >
        <span
          className={`font-mono-label whitespace-nowrap ${
            isStage ? 'text-[11px]' : 'text-[10px]'
          } ${mutedColor}`}
        >
          {slide.index_label}
        </span>
        <span
          className={`font-mono-label truncate ${
            isStage ? 'text-[11px]' : 'text-[9px]'
          } ${mutedColor}`}
        >
          {scopeLabel}
        </span>
      </div>

      {/* Editorial Body + Optional Framed Image / Resource Slot */}
      <div className={`my-auto ${isStage ? (hasImage ? 'py-2.5' : 'py-4') : 'py-2'}`}>
        <p
          className={`font-mono-label ${
            isStage ? (hasImage ? 'text-[10.5px] mb-2' : 'text-[11px] mb-4') : 'text-[9px] mb-1.5'
          } ${mutedColor}`}
        >
          {slide.eyebrow}
        </p>

        {slide.highlight_stat && (
          <p
            className={`font-display font-bold tracking-[-0.04em] leading-[0.9] tabular-nums ${
              isStage
                ? hasImage
                  ? 'text-4xl sm:text-5xl mb-2'
                  : slide.highlight_stat.length > 7
                    ? 'text-5xl sm:text-6xl mb-4'
                    : 'text-6xl sm:text-7xl mb-4'
                : 'text-2xl mb-1.5'
            }`}
          >
            {slide.highlight_stat}
          </p>
        )}

        <h3
          className={`headline-tight font-bold ${
            isStage
              ? hasImage
                ? 'text-2xl sm:text-[30px]'
                : slide.highlight_stat
                  ? 'text-3xl sm:text-[38px]'
                  : 'text-4xl sm:text-[46px]'
              : hasImage
                ? 'text-base line-clamp-2'
                : 'text-xl'
          }`}
        >
          {slide.headline}
        </h3>

        {hasImage && slide.image_url ? (
          <figure className={`mt-3.5 overflow-hidden border ${frameBorder}`}>
            <div
              className={`flex items-center justify-between gap-2 border-b px-2.5 ${
                isStage ? 'py-1.5' : 'py-1'
              } ${frameBar}`}
            >
              <span
                className={`font-mono-label truncate ${
                  isStage ? 'text-[9px]' : 'text-[7.5px]'
                }`}
              >
                FIG. // {slide.image_caption || 'PROJECT ARTIFACT'}
              </span>
              <span
                className={`h-1.5 w-1.5 shrink-0 ${
                  isDark || isAccent ? 'bg-[#D4FF00]' : 'bg-[#0A0A0A]'
                }`}
                aria-hidden="true"
              />
            </div>
            <div
              className={`w-full overflow-hidden ${
                isStage ? 'aspect-[16/9] max-h-[190px]' : 'aspect-[16/9] max-h-[82px]'
              }`}
            >
              <img
                src={slide.image_url}
                alt={slide.image_caption || `${slide.headline} visual artifact`}
                className="h-full w-full object-cover"
              />
            </div>
          </figure>
        ) : (
          <div className={`${ruleBg} ${isStage ? 'my-6 h-0.5 w-12' : 'my-3 h-0.5 w-8'}`} />
        )}

        <p
          className={`${bodyColor} ${
            hasImage ? (isStage ? 'mt-3.5' : 'mt-2') : ''
          } ${
            isStage
              ? hasImage
                ? 'line-clamp-3 text-sm leading-relaxed sm:text-[14.5px]'
                : 'text-[15px] leading-relaxed sm:text-base'
              : hasImage
                ? 'line-clamp-2 text-[11px] leading-snug'
                : 'line-clamp-3 text-xs leading-relaxed'
          }`}
        >
          {slide.body}
        </p>
      </div>

      {/* Bottom Archival Footer */}
      <div
        className={`flex items-center justify-between gap-3 border-t pt-3 ${hairlineColor}`}
      >
        <span
          className={`font-mono-label truncate ${
            isStage ? 'text-[10px]' : 'text-[9px]'
          } ${mutedColor}`}
        >
          {slide.footer_note || 'WRAPPA ARCHIVE'}
        </span>
        <div
          className={`inline-flex shrink-0 flex-col items-end ${
            isStage ? 'gap-0.5' : 'gap-0 scale-90 origin-right'
          }`}
        >
          <WrappaLogo
            surface={isDark ? 'dark' : isAccent ? 'accent' : 'light'}
            size="xs"
            subtle
          />
          <span
            data-wrappa-watermark="site"
            className={`font-mono leading-none tracking-[-0.02em] lowercase ${
              isStage ? 'text-[10px]' : 'text-[8.5px]'
            } ${
              isDark
                ? 'text-[#A3A3A3]/75'
                : isAccent
                  ? 'text-[#0A0A0A]/65'
                  : 'text-[#525252]/75'
            }`}
          >
            wrappa.site
          </span>
        </div>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`Select slide ${slide.index_label}: ${slide.headline}`}
        aria-pressed={selected}
        className="block w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
      >
        {content}
      </button>
    );
  }

  return content;
}
