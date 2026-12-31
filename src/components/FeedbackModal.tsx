import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Star, X } from 'lucide-react';
import { useFirebaseAuth } from '../contexts/FirebaseContext';
import { saveFeedbackToCloud } from '../lib/firebaseWraps';

const RATING_LABELS: Record<number, string> = {
  1: '1 · Needs work',
  2: '2 · Could be sharper',
  3: '3 · Solid start',
  4: '4 · Really sharp',
  5: '5 · Loved it',
};

interface FeedbackModalProps {
  open: boolean;
  scopeLabel: string;
  onClose: () => void;
  onSubmitted: () => void;
}

export function FeedbackModal({
  open,
  scopeLabel,
  onClose,
  onSubmitted,
}: FeedbackModalProps) {
  const { user } = useFirebaseAuth();
  const [rating, setRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const closeTimerRef = useRef<number | null>(null);

  // Reset modal internal state whenever opened fresh
  useEffect(() => {
    if (open) {
      setRating(0);
      setHoveredRating(0);
      setComment('');
      setSubmitting(false);
      setSubmitted(false);
      setError(null);
    }
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [open]);

  // Dismiss on Escape key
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating < 1 || submitting || submitted) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating,
          comment: comment.trim(),
          scope: scopeLabel || 'STUDIO',
          timestamp: new Date().toISOString(),
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg =
          data && typeof data.error === 'string'
            ? data.error
            : 'Could not send feedback right now. Please try again.';
        setError(msg);
        setSubmitting(false);
        return;
      }

      if (user?.uid && user.emailVerified) {
        void saveFeedbackToCloud({
          ownerId: user.uid,
          rating,
          comment: comment.trim(),
          scopeLabel: scopeLabel || 'STUDIO',
        }).catch((err) => {
          console.error('Could not mirror feedback to Firestore:', err);
        });
      }

      setSubmitted(true);
      setSubmitting(false);
      onSubmitted();

      closeTimerRef.current = window.setTimeout(() => {
        onClose();
      }, 1500);
    } catch {
      setError('Network error sending feedback. Please try again.');
      setSubmitting(false);
    }
  }

  const displayRating = hoveredRating || rating;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="feedback-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-modal-title"
          aria-describedby="feedback-modal-subtitle"
        >
          <motion.div
            key="feedback-dialog"
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[460px] border border-[#0A0A0A] bg-[#FFFFFF] p-7 text-[#0A0A0A] shadow-[8px_8px_0px_#0A0A0A] sm:p-8"
          >
            {/* Top Bar */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E5E5] pb-4">
              <div>
                <span className="inline-block border border-[#0A0A0A] bg-[#D4FF00] px-2 py-0.5 font-mono-label text-[10px] font-medium text-[#0A0A0A]">
                  POST-WRAP CHECK-IN
                </span>
                <h2
                  id="feedback-modal-title"
                  className="headline-tight mt-3 text-2xl font-bold text-[#0A0A0A] sm:text-3xl"
                >
                  How was your WRAPPA?
                </h2>
                <p
                  id="feedback-modal-subtitle"
                  className="mt-1.5 text-sm leading-relaxed text-[#525252]"
                >
                  Quick 10-second check to help shape the next version.
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close feedback modal"
                className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#E5E5E5] text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {submitted ? (
              <div className="py-10 text-center" role="status" aria-live="polite">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center border border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A] shadow-[3px_3px_0px_#0A0A0A]">
                  <Check className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="font-display text-xl font-bold tracking-[-0.02em] text-[#0A0A0A]">
                  Thanks for the feedback! ✓
                </p>
                <p className="font-mono-label mt-2 text-[10.5px] text-[#525252]">
                  CLOSING AUTOMATICALLY...
                </p>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
                {/* Interactive 1-5 Star Rating */}
                <div>
                  <span className="font-mono-label mb-2.5 block text-[11px] text-[#525252]">
                    YOUR RATING
                  </span>
                  <div
                    className="flex items-center gap-2"
                    role="radiogroup"
                    aria-label="Rate your WRAPPA from 1 to 5 stars"
                    onMouseLeave={() => setHoveredRating(0)}
                  >
                    {[1, 2, 3, 4, 5].map((value) => {
                      const active = value <= displayRating;
                      const isSelected = rating === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          aria-label={`${value} out of 5 stars — ${RATING_LABELS[value]}`}
                          onMouseEnter={() => setHoveredRating(value)}
                          onFocus={() => setHoveredRating(value)}
                          onBlur={() => setHoveredRating(0)}
                          onClick={() => setRating(value)}
                          className={`flex h-12 flex-1 items-center justify-center border transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] ${
                            active
                              ? 'border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A] shadow-[3px_3px_0px_#0A0A0A]'
                              : 'border-[#E5E5E5] bg-[#F7F7F5] text-[#525252] hover:border-[#0A0A0A] hover:bg-[#FFFFFF]'
                          }`}
                        >
                          <Star
                            className="h-5 w-5"
                            fill={active ? '#0A0A0A' : 'none'}
                            stroke="#0A0A0A"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>

                  <p className="font-mono-label mt-2.5 min-h-[16px] text-[10.5px] text-[#0A0A0A]">
                    {displayRating > 0
                      ? RATING_LABELS[displayRating]
                      : 'SELECT 1 TO 5 STARS'}
                  </p>
                </div>

                {/* Optional Comment */}
                <div>
                  <label
                    htmlFor="wrappa-feedback-comment"
                    className="font-mono-label mb-2 block text-[11px] text-[#525252]"
                  >
                    NOTES (OPTIONAL)
                  </label>
                  <textarea
                    id="wrappa-feedback-comment"
                    rows={3}
                    maxLength={1000}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="What worked well, or which upload type or format (like video or Figma) should we prioritize next?"
                    className="w-full resize-none border border-[#E5E5E5] bg-[#F7F7F5] p-3.5 text-sm leading-relaxed text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="border border-[#0A0A0A] bg-[#F7F7F5] px-3.5 py-2.5 text-xs font-medium text-[#0A0A0A]"
                  >
                    {error}
                  </div>
                )}

                {/* Actions */}
                <div className="space-y-3 pt-1">
                  <button
                    type="submit"
                    disabled={rating < 1 || submitting}
                    className="btn-tactile flex w-full items-center justify-center gap-2 border border-[#0A0A0A] bg-[#D4FF00] px-5 py-3.5 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#C6F000] disabled:cursor-not-allowed disabled:border-[#E5E5E5] disabled:bg-[#E5E5E5] disabled:text-[#737373] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
                  >
                    <span>{submitting ? 'SENDING...' : 'SUBMIT FEEDBACK'}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={onClose}
                      className="font-mono-label text-[10.5px] text-[#525252] underline-offset-4 transition-colors hover:text-[#0A0A0A] hover:underline cursor-pointer"
                    >
                      Skip for now
                    </button>
                  </div>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
