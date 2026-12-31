import { ArrowRight, Cloud, LogIn, LogOut } from 'lucide-react';
import type { User } from 'firebase/auth';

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
  const shortName =
    user?.displayName?.trim().split(/\s+/)[0] ||
    user?.email?.split('@')[0] ||
    'ACCOUNT';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E5E5E5] bg-[#FFFFFF]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-6 lg:px-10">
        <button
          type="button"
          onClick={onBrandClick}
          className="font-display text-lg font-bold tracking-[-0.04em] text-[#0A0A0A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A0A0A]"
        >
          WRAPPA
        </button>

        <nav aria-label="Primary navigation" className="flex items-center gap-3.5 sm:gap-6">
          <button
            type="button"
            onClick={onHowItWorksClick}
            className="hidden font-mono-label text-[11px] font-medium text-[#525252] transition-colors hover:text-[#0A0A0A] whitespace-nowrap shrink-0 cursor-pointer md:inline-block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A0A0A]"
          >
            HOW IT WORKS
          </button>

          <button
            type="button"
            onClick={onTryDemoClick}
            className="font-mono-label text-[11px] font-medium text-[#0A0A0A] underline-offset-4 transition-colors hover:underline whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A0A0A]"
          >
            TRY DEMO
          </button>

          {authReady && user ? (
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={onOpenSavedClick}
                className="inline-flex items-center gap-1.5 border border-[#0A0A0A] bg-[#FFFFFF] px-2.5 py-1.5 font-mono-label text-[10.5px] font-medium text-[#0A0A0A] transition-colors hover:bg-[#F7F7F5] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
              >
                <Cloud className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>SAVED{savedCount > 0 ? ` (${savedCount})` : ''}</span>
              </button>

              <button
                type="button"
                onClick={onSignOutClick}
                title={`Signed in as ${user.email || shortName} — click to sign out`}
                aria-label={`Sign out ${shortName}`}
                className="hidden items-center gap-1.5 font-mono-label text-[10.5px] font-medium text-[#525252] transition-colors hover:text-[#0A0A0A] whitespace-nowrap shrink-0 cursor-pointer sm:inline-flex focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A0A0A]"
              >
                <span className="max-w-[90px] truncate uppercase">{shortName}</span>
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignInClick}
              disabled={!authReady || signingIn}
              className="inline-flex items-center gap-1.5 font-mono-label text-[11px] font-medium text-[#525252] transition-colors hover:text-[#0A0A0A] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0A0A0A]"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{signingIn ? 'SIGNING IN...' : 'SIGN IN'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onStartRecapClick}
            className="btn-tactile inline-flex items-center gap-1.5 border border-[#0A0A0A] bg-[#D4FF00] px-3.5 py-2 font-mono-label text-[11px] font-medium text-[#0A0A0A] hover:bg-[#C6F000] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
          >
            <span>START YOUR WRAP</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        </nav>
      </div>
    </header>
  );
}
