import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanvaExportPayload,
  buildLinkedInComposerUrl,
  buildWhatsAppShareUrl,
  formatCaptionWithSite,
  supportsNativeShare,
  WRAPPA_SITE_URL,
} from './shareWrap';
import type { QuietWrappedSlide } from '../types/quietwrapped';

test('formatCaptionWithSite appends wrappa.site once without duplicating existing references', () => {
  const plain = formatCaptionWithSite('Shipped 48 sprints in Q1.');
  assert.ok(plain.includes('Shipped 48 sprints in Q1.'));
  assert.ok(plain.includes(WRAPPA_SITE_URL));

  const alreadyIncluded = formatCaptionWithSite('Wrapped on https://wrappa.site — zero fluff.');
  assert.equal(alreadyIncluded, 'Wrapped on https://wrappa.site — zero fluff.');

  const bareDomain = formatCaptionWithSite('Built with wrappa.site');
  assert.equal(bareDomain, 'Built with wrappa.site');

  assert.equal(formatCaptionWithSite('   '), WRAPPA_SITE_URL);
});

test('buildWhatsAppShareUrl creates a pre-filled wa.me link with edited caption and wrappa.site', () => {
  const url = buildWhatsAppShareUrl('My Q1 Proof of Work recap!');
  assert.ok(url.startsWith('https://wa.me/?text='));
  const decoded = decodeURIComponent(url.replace('https://wa.me/?text=', ''));
  assert.ok(decoded.includes('My Q1 Proof of Work recap!'));
  assert.ok(decoded.includes('https://wrappa.site'));
});

test('buildLinkedInComposerUrl builds safe LinkedIn feed composer URLs', () => {
  const withText = buildLinkedInComposerUrl('Six slides on shipping clean systems.');
  assert.ok(withText.startsWith('https://www.linkedin.com/feed/?shareActive=true&text='));
  assert.ok(decodeURIComponent(withText).includes('Six slides on shipping clean systems.'));

  assert.equal(
    buildLinkedInComposerUrl('   '),
    'https://www.linkedin.com/feed/?shareActive=true',
  );
});

test('supportsNativeShare accurately detects share and file-sharing support', () => {
  assert.deepEqual(supportsNativeShare(undefined), {
    supported: false,
    supportsFiles: false,
  });

  assert.deepEqual(
    supportsNativeShare({
      share: async () => undefined,
    }),
    { supported: true, supportsFiles: false },
  );

  assert.deepEqual(
    supportsNativeShare({
      share: async () => undefined,
      canShare: () => true,
    }),
    { supported: true, supportsFiles: true },
  );
});

test('buildCanvaExportPayload sanitizes and preserves slide structure without leaking raw image payloads', () => {
  const slides: QuietWrappedSlide[] = [
    {
      id: 's1',
      index_label: '01 / 02',
      type: 'cover',
      polarity: 'dark',
      eyebrow: 'Q1 BUILD RECAP',
      headline: 'The Systems Architect',
      highlight_stat: '142 HRS',
      body: 'Focused deep work across product and infrastructure.',
      footer_note: 'VERIFIED SIGNALS',
      image_url: 'data:image/png;base64,HUGE_LOCAL_PAYLOAD',
    },
  ];

  const payload = buildCanvaExportPayload({
    scopeLabel: '  PROJECT WRAP  ',
    archetypeTitle: 'The Systems Architect',
    slides,
  });

  assert.equal(payload.scopeLabel, 'PROJECT WRAP');
  assert.equal(payload.dimensions.width, 1080);
  assert.equal(payload.dimensions.height, 1350);
  assert.equal(payload.slides.length, 1);
  assert.equal(payload.slides[0].headline, 'The Systems Architect');
  assert.equal('image_url' in payload.slides[0], false);
});
