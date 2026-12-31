import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveInitialTheme } from '../contexts/ThemeContext';
import {
  isSupportedLanguage,
  LANGUAGE_META,
  resolveInitialLanguage,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
} from './i18n';
import { validateSynthesisRequest } from './synthesisSchema';
import { buildSynthesisPayload } from './parsers';
import { buildSystemInstruction } from '../../api/synthesize';
import type { UploadedSourceFile } from '../types/quietwrapped';

test('resolveInitialTheme honors stored preference and falls back to system preference', () => {
  assert.equal(resolveInitialTheme('dark', false), 'dark');
  assert.equal(resolveInitialTheme('light', true), 'light');
  assert.equal(resolveInitialTheme(null, true), 'dark');
  assert.equal(resolveInitialTheme(null, false), 'light');
  assert.equal(resolveInitialTheme('invalid', true), 'dark');
});

test('resolveInitialLanguage defaults to en and validates supported locales', () => {
  assert.equal(resolveInitialLanguage('en'), 'en');
  assert.equal(resolveInitialLanguage('fr'), 'fr');
  assert.equal(resolveInitialLanguage('es'), 'es');
  assert.equal(resolveInitialLanguage(null), 'en');
  assert.equal(resolveInitialLanguage('de'), 'en');
  assert.equal(isSupportedLanguage('fr'), true);
  assert.equal(isSupportedLanguage('jp'), false);
});

test('TRANSLATIONS covers EN, FR, and ES with non-empty distinct editorial copy', () => {
  assert.deepEqual([...SUPPORTED_LANGUAGES], ['en', 'fr', 'es']);

  for (const lang of SUPPORTED_LANGUAGES) {
    const dict = TRANSLATIONS[lang];
    assert.ok(LANGUAGE_META[lang].code.length === 2);
    assert.ok(dict.hero.headline.length > 10);
    assert.ok(dict.hero.subheadline.length > 20);
    assert.ok(dict.loader.synthesisMessages.length >= 3);
    assert.ok(dict.feedback.title.length > 5);
    assert.equal(Object.keys(dict.feedback.ratingLabels).length, 5);
    assert.equal(dict.landing.faqItems.length, 4);
  }

  assert.notEqual(TRANSLATIONS.en.hero.headline, TRANSLATIONS.fr.hero.headline);
  assert.notEqual(TRANSLATIONS.en.hero.headline, TRANSLATIONS.es.hero.headline);
  assert.notEqual(TRANSLATIONS.fr.hero.headline, TRANSLATIONS.es.hero.headline);
  assert.notEqual(
    TRANSLATIONS.en.loader.synthesisMessages[0],
    TRANSLATIONS.fr.loader.synthesisMessages[0],
  );
  assert.notEqual(
    TRANSLATIONS.en.loader.synthesisMessages[0],
    TRANSLATIONS.es.loader.synthesisMessages[0],
  );
});

test('buildSynthesisPayload and validateSynthesisRequest preserve and validate language code', () => {
  const sampleFile: UploadedSourceFile = {
    id: 'doc-1',
    source: 'docs',
    category: 'docs_notes',
    fileName: 'sprint-notes.md',
    fileSizeBytes: 512,
    rawThreadCount: 1,
    meaningfulThreadCount: 1,
    threads: [
      {
        id: 't1',
        source: 'docs',
        category: 'docs_notes',
        title: 'Launch Milestone Notes',
        date: '2026-04-01',
        monthKey: '2026-04',
        messageCount: 4,
        userMessageCount: 4,
        charCount: 1200,
        samplePrompts: ['Shipped payments v2 behind feature flag and cut p99 latency by 45%.'],
      },
    ],
  };

  const { payload: payloadFr } = buildSynthesisPayload([sampleFile], {
    scope: 'project',
    outputFormat: 'slides',
    projectQuery: 'Payments v2',
    language: 'fr',
  });
  assert.equal(payloadFr.language, 'fr');

  const validatedFr = validateSynthesisRequest(payloadFr);
  assert.equal(validatedFr.ok, true);
  if (validatedFr.ok) {
    assert.equal(validatedFr.data.language, 'fr');
  }

  const withoutLang = { ...payloadFr };
  delete withoutLang.language;
  const validatedDefault = validateSynthesisRequest(withoutLang);
  assert.equal(validatedDefault.ok, true);
  if (validatedDefault.ok) {
    assert.equal(validatedDefault.data.language, 'en');
  }

  const invalidLang = validateSynthesisRequest({ ...payloadFr, language: 'de' });
  assert.equal(invalidLang.ok, false);
});

test('buildSystemInstruction instructs Gemini to write in selected language', () => {
  const enPrompt = buildSystemInstruction('en');
  const frPrompt = buildSystemInstruction('fr');
  const esPrompt = buildSystemInstruction('es');

  assert.match(enPrompt, /English/);
  assert.match(frPrompt, /French|Français/);
  assert.match(esPrompt, /Spanish|Español/);
});
