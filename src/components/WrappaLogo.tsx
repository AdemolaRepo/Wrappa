import { useTheme } from '../contexts/ThemeContext';

export type WrappaSurface = 'auto' | 'light' | 'dark' | 'accent';
export type WrappaLogoSize = 'xs' | 'sm' | 'md' | 'lg';

interface WrappaLogoProps {
  surface?: WrappaSurface;
  size?: WrappaLogoSize;
  showWordmark?: boolean;
  subtle?: boolean;
  className?: string;
}

const SIZE_CONFIG: Record<
  WrappaLogoSize,
  { gap: string; img: string; text: string }
> = {
  xs: {
    gap: 'gap-1.5',
    img: 'h-3.5 w-3.5',
    text: 'text-[11px]',
  },
  sm: {
    gap: 'gap-2',
    img: 'h-5 w-5',
    text: 'text-[15px]',
  },
  md: {
    gap: 'gap-2.5',
    img: 'h-7 w-7',
    text: 'text-lg',
  },
  lg: {
    gap: 'gap-3',
    img: 'h-9 w-9',
    text: 'text-2xl',
  },
};

export function WrappaLogo({
  surface = 'auto',
  size = 'md',
  showWordmark = true,
  subtle = false,
  className = '',
}: WrappaLogoProps) {
  const { isDark: themeIsDark } = useTheme();
  const resolvedSurface: 'light' | 'dark' | 'accent' =
    surface === 'auto' ? (themeIsDark ? 'dark' : 'light') : surface;

  const cfg = SIZE_CONFIG[size];
  const isDark = resolvedSurface === 'dark';
  const isAccent = resolvedSurface === 'accent';

  const wordmarkColor = isDark
    ? subtle
      ? 'text-[#A3A3A3]'
      : 'text-[#F7F7F5]'
    : isAccent
      ? subtle
        ? 'text-[#0A0A0A]/80'
        : 'text-[#0A0A0A]'
      : subtle
        ? 'text-[#525252]'
        : 'text-[#0A0A0A]';

  return (
    <span
      data-wrappa-logo={resolvedSurface}
      className={`inline-flex items-center ${cfg.gap} select-none whitespace-nowrap shrink-0 ${className}`}
    >
      {isDark ? (
        <img
          src="/wrappa-icon-dark.png"
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`${cfg.img} shrink-0 object-contain ${subtle ? 'opacity-85' : ''}`}
        />
      ) : (
        <img
          src="/wrappa-icon.png"
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`${cfg.img} shrink-0 object-contain mix-blend-multiply`}
        />
      )}

      {showWordmark && (
        <span
          className={`font-display font-bold leading-none tracking-[-0.04em] uppercase ${cfg.text} ${wordmarkColor}`}
        >
          WRAPPA
        </span>
      )}
    </span>
  );
}
