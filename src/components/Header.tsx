import { ArrowRight, ChevronDown, Cloud, LogIn, LogOut, Moon, Sun } from 'lucide-react';
import type { User } from 'firebase/auth';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import { LANGUAGE_META, SUPPORTED_LANGUAGES } from '../lib/i18n';
import type { AppLanguage } from '../types/quietwrapped';
import { WrappaLogo } from './WrappaLogo';

interface HeaderProps {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  savedCount: number;
  onBrandClick: () => void;
  onHowItWorksClick: () => void;
  onTryDemoClick: () => void;
  onStartRecapClick: () => void;
  onOpenSavedClick: () => void;
  onSignInClick: () => void;
  onSignOutClick: () => void;
}

export function Header({
  user,
  authReady,
  signingIn,
  savedCount,
  onBrandClick,
  onHowItWorksClick,
  onTryDemoClick,
  onStartRecapClick,
  onOpenSavedClick,
  onSignInClick,
  onSignOutClick,
}: HeaderProps) {
  const { isDark, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();

  const shortName =
    user?.displayName?.trim().split(/\s+/)[0] ||
    user?.email?.split('@')[0] ||
    'ACCOUNT';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E5E5E5] bg-[#FFFFFF]/95 backdrop-blur-sm transition-colors duration-150 dark:border-[#262626] dark:bg-[#0A0A0A]/95">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-2.5 px-4 sm:gap-4 sm:px-6 lg:px-10">
        <button
          type="button"
          onClick={onBrandClick}
          aria-label="WRAPPA Home"
          className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
        >
          <span className="hidden sm:inline-flex">
            <WrappaLogo surface="auto" size="md" />
          </span>
          <span className="inline-flex sm:hidden">
            <WrappaLogo surface="auto" size="sm" />
          </span>
        </button>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-2 sm:gap-4 lg:gap-5"
        >
          <button
            type="button"
            onClick={onHowItWorksClick}
            className="hidden font-mono-label text-[11px] font-medium text-[#525252] transition-colors hover:text-[#0A0A0A] dark:text-[#A3A3A3] dark:hover:text-[#F7F7F5] whitespace-nowrap shrink-0 cursor-pointer lg:inline-block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
          >
            {t.nav.howItWorks}
          </button>

          <button
            type="button"
            onClick={onTryDemoClick}
            className="font-mono-label text-[10.5px] font-medium text-[#0A0A0A] underline-offset-4 transition-colors hover:underline dark:text-[#F7F7F5] sm:text-[11px] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
          >
            {t.nav.tryDemo}
          </button>

          {/* Compact Utility Group: EN/FR/ES Dropdown + Light/Dark Toggle */}
          <div className="inline-flex shrink-0 items-center border border-[#E5E5E5] bg-[#F7F7F5] dark:border-[#262626] dark:bg-[#141414]">
            <div className="relative flex items-center">
              <select
                aria-label={t.nav.languageLabel}
                value={language}
                onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                className="h-8 appearance-none bg-transparent pl-2.5 pr-6 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#0A0A0A] transition-colors hover:bg-[#FFFFFF] focus:outline-none dark:text-[#F7F7F5] dark:hover:bg-[#1E1E1E] cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((code) => (
                  <option
                    key={code}
                    value={code}
                    className="bg-[#FFFFFF] text-[#0A0A0A] dark:bg-[#141414] dark:text-[#F7F7F5]"
                  >
                    {LANGUAGE_META[code].code}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-1.5 h-3 w-3 text-[#525252] dark:text-[#A3A3A3]"
                aria-hidden="true"
              />
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? t.nav.switchToLight : t.nav.switchToDark}
              title={isDark ? t.nav.switchToLight : t.nav.switchToDark}
              aria-pressed={isDark}
              className="flex h-8 w-8 items-center justify-center border-l border-[#E5E5E5] text-[#0A0A0A] transition-colors hover:bg-[#D4FF00] hover:text-[#0A0A0A] dark:border-[#262626] dark:text-[#F7F7F5] dark:hover:bg-[#D4FF00] dark:hover:text-[#0A0A0A] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          {authReady && user ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenSavedClick}
                className="inline-flex items-center gap-1.5 border border-[#0A0A0A] bg-[#FFFFFF] px-2.5 py-1.5 font-mono-label text-[10.5px] font-medium text-[#0A0A0A] transition-colors hover:bg-[#F7F7F5] dark:border-[#262626] dark:bg-[#141414] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
              >
                <Cloud className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="hidden xs:inline sm:inline">
                  {t.nav.saved}
                  {savedCount > 0 ? ` (${savedCount})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={onSignOutClick}
                title={`Signed in as ${user.email || shortName} — click to sign out`}
                aria-label={`Sign out ${shortName}`}
                className="hidden items-center gap-1.5 font-mono-label text-[10.5px] font-medium text-[#525252] transition-colors hover:text-[#0A0A0A] dark:text-[#A3A3A3] dark:hover:text-[#F7F7F5] whitespace-nowrap shrink-0 cursor-pointer md:inline-flex focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
              >
                <span className="max-w-[80px] truncate uppercase">{shortName}</span>
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignInClick}
              disabled={!authReady || signingIn}
              aria-label={signingIn ? t.nav.signingIn : t.nav.signIn}
              className="inline-flex h-8 items-center gap-1.5 border border-transparent px-1.5 font-mono-label text-[10.5px] font-medium text-[#525252] transition-colors hover:text-[#0A0A0A] disabled:opacity-50 dark:text-[#A3A3A3] dark:hover:text-[#F7F7F5] sm:border-none sm:px-0 sm:text-[11px] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {signingIn ? t.nav.signingIn : t.nav.signIn}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onStartRecapClick}
            className="btn-tactile hidden items-center gap-1.5 border border-[#0A0A0A] bg-[#D4FF00] px-3.5 py-2 font-mono-label text-[11px] font-medium text-[#0A0A0A] hover:bg-[#C6F000] dark:border-[#D4FF00] md:inline-flex whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00]"
          >
            <span>{t.nav.startWrap}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        </nav>
      </div>
    </header>
  );
}
