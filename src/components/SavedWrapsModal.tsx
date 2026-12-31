import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Cloud, RefreshCw, Trash2, X } from 'lucide-react';
import type { SavedWrapRecord } from '../lib/firebaseSanitize';

interface SavedWrapsModalProps {
  open: boolean;
  isSignedIn: boolean;
  loading: boolean;
  error: string | null;
  wraps: SavedWrapRecord[];
  activeCloudWrapId: string | null;
  deletingId: string | null;
  onClose: () => void;
  onSignIn: () => void;
  onRefresh: () => void;
  onOpenWrap: (record: SavedWrapRecord) => void;
  onDeleteWrap: (wrapId: string) => void;
}

function formatSavedDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return 'Saved';
  }
}

export function SavedWrapsModal({
  open,
  isSignedIn,
  loading,
  error,
  wraps,
  activeCloudWrapId,
  deletingId,
  onClose,
  onSignIn,
  onRefresh,
  onOpenWrap,
  onDeleteWrap,
}: SavedWrapsModalProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="saved-wraps-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="saved-wraps-title"
        >
          <motion.div
            key="saved-wraps-panel"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-[600px] flex-col border border-[#0A0A0A] bg-[#FFFFFF] text-[#0A0A0A] shadow-[8px_8px_0px_#0A0A0A]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E5E5] px-6 py-5 sm:px-7">
              <div>
                <span className="inline-flex items-center gap-1.5 border border-[#0A0A0A] bg-[#D4FF00] px-2 py-0.5 font-mono-label text-[10px] font-medium text-[#0A0A0A]">
                  <Cloud className="h-3 w-3" aria-hidden="true" />
                  <span>CLOUD LIBRARY</span>
                </span>
                <h2
                  id="saved-wraps-title"
                  className="headline-tight mt-2.5 text-2xl font-bold text-[#0A0A0A]"
                >
                  Saved Wraps
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {isSignedIn && (
                  <button
                    type="button"
                    onClick={onRefresh}
                    disabled={loading}
                    aria-label="Refresh saved wraps"
                    className="flex h-8 w-8 items-center justify-center border border-[#E5E5E5] text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] hover:bg-[#F7F7F5] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close saved wraps library"
                  className="flex h-8 w-8 items-center justify-center border border-[#E5E5E5] text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-7">
              {!isSignedIn ? (
                <div className="border border-dashed border-[#0A0A0A]/40 bg-[#F7F7F5] p-6 text-center">
                  <p className="text-sm font-medium text-[#0A0A0A]">
                    Sign in with Google to save and revisit your wraps across sessions.
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#525252]">
                    Your raw upload files and screenshots always stay strictly local in your browser.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="btn-tactile mt-5 inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#D4FF00] px-5 py-2.5 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#C6F000] cursor-pointer"
                  >
                    <span>SIGN IN WITH GOOGLE</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : error ? (
                <div
                  role="alert"
                  className="border border-[#0A0A0A] bg-[#F7F7F5] px-4 py-3 text-xs font-medium text-[#0A0A0A]"
                >
                  {error}
                </div>
              ) : loading && wraps.length === 0 ? (
                <div className="py-12 text-center font-mono-label text-xs text-[#525252]">
                  LOADING YOUR SAVED WRAPS...
                </div>
              ) : wraps.length === 0 ? (
                <div className="border border-dashed border-[#A3A3A3] bg-[#F7F7F5] p-6 text-center">
                  <p className="text-sm font-medium text-[#0A0A0A]">No saved wraps yet.</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#525252]">
                    Generate a wrap (or open the Demo Studio) and click{' '}
                    <span className="font-semibold text-[#0A0A0A]">SAVE TO CLOUD</span> to store it
                    here.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {wraps.map((item) => {
                    const isCurrent = activeCloudWrapId === item.id;
                    const isDeleting = deletingId === item.id;
                    return (
                      <li
                        key={item.id}
                        className={`flex flex-col gap-3 border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                          isCurrent
                            ? 'border-[#0A0A0A] bg-[#F7F7F5] shadow-[3px_3px_0px_#0A0A0A]'
                            : 'border-[#E5E5E5] bg-[#FFFFFF] hover:border-[#0A0A0A]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="border border-[#0A0A0A] bg-[#D4FF00] px-1.5 py-0.5 font-mono-label text-[9.5px] font-medium text-[#0A0A0A]">
                              {item.scopeLabel}
                            </span>
                            <span className="font-mono-label text-[10px] text-[#525252]">
                              {formatSavedDate(item.updatedAtMs)} · {item.slides.length} CARDS
                            </span>
                          </div>
                          <p className="font-display mt-2 truncate text-base font-bold text-[#0A0A0A]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[#525252]">
                            {item.sourcesLabel}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenWrap(item)}
                            className="inline-flex items-center gap-1.5 border border-[#0A0A0A] bg-[#0A0A0A] px-3.5 py-2 font-mono-label text-[10.5px] font-medium text-[#FFFFFF] transition-colors hover:bg-[#D4FF00] hover:text-[#0A0A0A] cursor-pointer whitespace-nowrap"
                          >
                            <span>{isCurrent ? 'OPEN' : 'LOAD'}</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteWrap(item.id)}
                            disabled={isDeleting}
                            aria-label={`Delete saved wrap ${item.title}`}
                            className="flex h-8 w-8 items-center justify-center border border-[#E5E5E5] text-[#525252] transition-colors hover:border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF] disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
