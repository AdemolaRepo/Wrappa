import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff, Sparkles } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { LANGUAGE_META } from '../lib/i18n';
import type { InterviewContext } from '../types/quietwrapped';

type InterviewField = keyof InterviewContext;

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface QuestionSpec {
  field: InterviewField;
  index: string;
  question: string;
  placeholder: string;
  multiline?: boolean;
}

interface MiniInterviewCardProps {
  value: InterviewContext;
  onChange: (next: InterviewContext) => void;
}

export function MiniInterviewCard({ value, onChange }: MiniInterviewCardProps) {
  const { language, t } = useLanguage();
  const [speechSupported, setSpeechSupported] = useState(false);
  const [listeningField, setListeningField] = useState<InterviewField | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const valueRef = useRef<InterviewContext>(value);
  valueRef.current = value;
  const baseTextRef = useRef<string>('');

  const questions: QuestionSpec[] = [
    {
      field: 'role',
      index: 'Q1',
      question: t.interview.q1,
      placeholder: t.interview.q1Placeholder,
    },
    {
      field: 'proudestMoment',
      index: 'Q2',
      question: t.interview.q2,
      placeholder: t.interview.q2Placeholder,
      multiline: true,
    },
    {
      field: 'highlights',
      index: 'Q3',
      question: t.interview.q3,
      placeholder: t.interview.q3Placeholder,
    },
  ];

  useEffect(() => {
    setSpeechSupported(Boolean(getSpeechRecognitionCtor()));
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const answeredCount = [value.role, value.proudestMoment, value.highlights].filter(
    (s) => s.trim().length > 0,
  ).length;

  function updateField(field: InterviewField, text: string) {
    onChange({
      ...valueRef.current,
      [field]: text.slice(0, 400),
    });
  }

  function stopListening() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already ended
    }
    recognitionRef.current = null;
    setListeningField(null);
  }

  function toggleVoiceForField(field: InterviewField) {
    setVoiceError(null);
    if (listeningField === field) {
      stopListening();
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechSupported(false);
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = LANGUAGE_META[language].speechLocale;
      recognition.continuous = false;
      recognition.interimResults = true;

      const existing = valueRef.current[field].trim();
      baseTextRef.current = existing;

      recognition.onresult = (event) => {
        let spoken = '';
        for (let i = 0; i < event.results.length; i++) {
          spoken += event.results[i][0]?.transcript ?? '';
        }
        const cleaned = spoken.trim();
        if (!cleaned) return;
        const combined = baseTextRef.current ? `${baseTextRef.current} ${cleaned}` : cleaned;
        updateField(field, combined);
      };

      recognition.onerror = (event) => {
        const errCode = event?.error ?? '';
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setVoiceError('Microphone access was blocked. Allow mic permission or type your answer.');
        } else if (errCode && errCode !== 'aborted' && errCode !== 'no-speech') {
          setVoiceError('Voice dictation paused. You can retry or type directly.');
        }
        setListeningField(null);
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setListeningField((curr) => (curr === field ? null : curr));
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      setListeningField(field);
      recognition.start();
    } catch {
      setVoiceError('Could not start browser voice dictation. Type your answer directly.');
      setListeningField(null);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      aria-labelledby="mini-interview-heading"
      className="mt-6 border border-[#0A0A0A] bg-[#F7F7F5] p-5 shadow-[4px_4px_0px_#0A0A0A] dark:border-[#262626] dark:bg-[#0A0A0A] dark:shadow-[4px_4px_0px_#D4FF00] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0A0A0A]/15 pb-3.5 dark:border-[#262626]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 border border-[#0A0A0A] bg-[#D4FF00] px-2 py-0.5 font-mono-label text-[9.5px] font-medium text-[#0A0A0A] dark:border-[#D4FF00]">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>{t.interview.badge}</span>
          </span>
          <h3
            id="mini-interview-heading"
            className="font-mono-label text-[11px] font-medium text-[#0A0A0A] dark:text-[#F7F7F5]"
          >
            {t.interview.heading}
          </h3>
        </div>

        <span
          className={`font-mono-label px-2 py-0.5 text-[9.5px] font-medium ${
            answeredCount > 0
              ? 'border border-[#0A0A0A] bg-[#0A0A0A] text-[#D4FF00] dark:border-[#D4FF00] dark:bg-[#141414]'
              : 'text-[#525252] dark:text-[#A3A3A3]'
          }`}
        >
          {answeredCount > 0 ? `${answeredCount} / 3 ${t.interview.addedSuffix}` : t.interview.optionalHint}
        </span>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-[#525252] dark:text-[#A3A3A3]">
        {t.interview.intro}
        {speechSupported ? t.interview.introVoiceSuffix : '.'}
      </p>

      <div className="mt-4 space-y-4">
        {questions.map(({ field, index, question, placeholder, multiline }) => {
          const isListening = listeningField === field;
          const inputId = `mini-interview-${field}`;

          return (
            <div key={field}>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor={inputId}
                  className="text-xs font-semibold text-[#0A0A0A] dark:text-[#F7F7F5]"
                >
                  <span className="font-mono-label mr-1.5 text-[10px] text-[#525252] dark:text-[#A3A3A3]">
                    {index}.
                  </span>
                  {question}
                </label>

                {isListening && (
                  <span
                    role="status"
                    aria-live="polite"
                    className="font-mono-label border border-[#0A0A0A] bg-[#D4FF00] px-1.5 py-0.5 text-[9px] font-medium text-[#0A0A0A] dark:border-[#D4FF00]"
                  >
                    {t.interview.listening}
                  </span>
                )}
              </div>

              <div className="relative">
                {multiline ? (
                  <textarea
                    id={inputId}
                    rows={2}
                    maxLength={400}
                    value={value[field]}
                    onChange={(e) => updateField(field, e.target.value)}
                    placeholder={placeholder}
                    className={`w-full resize-none border bg-[#FFFFFF] py-2.5 pl-3.5 text-sm leading-relaxed text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-none dark:bg-[#141414] dark:text-[#F7F7F5] dark:placeholder:text-[#737373] dark:focus:border-[#D4FF00] ${
                      speechSupported ? 'pr-12' : 'pr-3.5'
                    } ${
                      isListening
                        ? 'border-[#0A0A0A] ring-2 ring-[#D4FF00] dark:border-[#D4FF00]'
                        : 'border-[#E5E5E5] hover:border-[#0A0A0A] dark:border-[#262626] dark:hover:border-[#D4FF00]'
                    }`}
                  />
                ) : (
                  <input
                    id={inputId}
                    type="text"
                    maxLength={400}
                    value={value[field]}
                    onChange={(e) => updateField(field, e.target.value)}
                    placeholder={placeholder}
                    className={`w-full border bg-[#FFFFFF] py-2.5 pl-3.5 text-sm text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-none dark:bg-[#141414] dark:text-[#F7F7F5] dark:placeholder:text-[#737373] dark:focus:border-[#D4FF00] ${
                      speechSupported ? 'pr-12' : 'pr-3.5'
                    } ${
                      isListening
                        ? 'border-[#0A0A0A] ring-2 ring-[#D4FF00] dark:border-[#D4FF00]'
                        : 'border-[#E5E5E5] hover:border-[#0A0A0A] dark:border-[#262626] dark:hover:border-[#D4FF00]'
                    }`}
                  />
                )}

                {speechSupported && (
                  <button
                    type="button"
                    onClick={() => toggleVoiceForField(field)}
                    aria-label={
                      isListening
                        ? `Stop voice input for ${question}`
                        : `Speak answer for ${question}`
                    }
                    aria-pressed={isListening}
                    title={isListening ? 'Stop dictation' : 'Speak your answer'}
                    className={`absolute right-2 ${
                      multiline ? 'top-2' : 'top-1/2 -translate-y-1/2'
                    } flex h-8 w-8 items-center justify-center border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A] dark:focus-visible:outline-[#D4FF00] ${
                      isListening
                        ? 'border-[#0A0A0A] bg-[#D4FF00] text-[#0A0A0A] dark:border-[#D4FF00]'
                        : 'border-[#E5E5E5] bg-[#F7F7F5] text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#D4FF00] dark:border-[#262626] dark:bg-[#0A0A0A] dark:text-[#F7F7F5] dark:hover:border-[#D4FF00] dark:hover:bg-[#D4FF00] dark:hover:text-[#0A0A0A]'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {voiceError && (
        <p
          role="alert"
          className="mt-3 border border-[#0A0A0A] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#0A0A0A] dark:border-[#D4FF00] dark:bg-[#141414] dark:text-[#F7F7F5]"
        >
          {voiceError}
        </p>
      )}
    </motion.div>
  );
}
