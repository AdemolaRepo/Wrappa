import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSynthesisPayload,
  isTrivialPrompt,
  parseAnyAIChatExport,
  parseChatGPT,
  parseClaude,
  parseDocOrNote,
  parseGemini,
  parseMediaArtifact,
  parseSlack,
  parseWhatsApp,
  validateContextUrl,
  validateLinkedinUrl,
} from './parsers';
import {
  normalizeRecapResponse,
  validateFeedbackRequest,
  validateSynthesisRequest,
} from './synthesisSchema';
import {
  attachInitialSlideImages,
  extractUploadedImages,
  formatImageCaption,
  isSafeRasterDataUrl,
} from './slideMedia';
import type { QuietWrappedSlide, UploadedSourceFile } from '../types/quietwrapped';

test('isTrivialPrompt strips short messages, greetings, and one-off lookups', () => {
  assert.equal(isTrivialPrompt('hi'), true);
  assert.equal(isTrivialPrompt('Thank you!'), true);
  assert.equal(isTrivialPrompt('what is the weather in Berlin?'), true);
  assert.equal(isTrivialPrompt('convert 120 kg to lbs'), true);
  assert.equal(
    isTrivialPrompt('Design a fault-tolerant parser for tree-structured conversation exports.'),
    false,
  );
});

test('parseChatGPT parses mapping tree conversations and extracts user prompts', () => {
  const sample = JSON.stringify([
    {
      id: 'c-1',
      title: 'Distributed Cache Architecture',
      create_time: 1773532800, // 2026-03-15 UTC
      mapping: {
        root: { id: 'root', message: null },
        n1: {
          id: 'n1',
          message: {
            author: { role: 'user' },
            create_time: 1773532801,
            content: { parts: ['hi'] },
          },
        },
        n2: {
          id: 'n2',
          message: {
            author: { role: 'user' },
            create_time: 1773532810,
            content: {
              parts: [
                'Help me compare write-through vs write-behind caching for a multi-region Postgres read layer.',
              ],
            },
          },
        },
        n3: {
          id: 'n3',
          message: {
            author: { role: 'assistant' },
            create_time: 1773532820,
            content: { parts: ['Here is a breakdown of consistency and latency trade-offs...'] },
          },
        },
      },
    },
  ]);

  const threads = parseChatGPT(sample);
  assert.equal(threads.length, 1);
  assert.equal(threads[0].title, 'Distributed Cache Architecture');
  assert.equal(threads[0].date, '2026-03-15');
  assert.equal(threads[0].messageCount, 3);
  assert.equal(threads[0].samplePrompts.length, 1);
  assert.match(threads[0].samplePrompts[0], /write-through vs write-behind/i);
});

test('parseClaude parses both JSON exports and Markdown transcript fallbacks', () => {
  const jsonExport = JSON.stringify([
    {
      uuid: 'cl-1',
      name: 'QuietWrapped Typography System',
      created_at: '2026-06-10T14:22:00Z',
      chat_messages: [
        {
          sender: 'human',
          text: 'Refine a strict black-and-white editorial grid inspired by exhibition catalogs.',
        },
        {
          sender: 'assistant',
          text: 'Use 1px hairlines, alternating dark and light polarity, and tight display tracking.',
        },
      ],
    },
  ]);

  const jsonThreads = parseClaude(jsonExport, 'conversations.json');
  assert.equal(jsonThreads.length, 1);
  assert.equal(jsonThreads[0].source, 'claude');
  assert.equal(jsonThreads[0].date, '2026-06-10');

  const mdExport = `# Compiler Pass Optimization
Date: 2026-07-04
Human: How can I eliminate redundant AST allocations during constant folding in TypeScript?
Assistant: Reuse existing literal nodes or emit an arena-backed IR buffer.
---
# Retrieval Evaluation Harness
Date: 2026-08-19
Human: Build a deterministic recall@k benchmark for hybrid BM25 and dense embeddings.`;

  const mdThreads = parseClaude(mdExport, 'notes.md');
  assert.equal(mdThreads.length, 2);
  assert.equal(mdThreads[0].title, 'Compiler Pass Optimization');
  assert.equal(mdThreads[0].date, '2026-07-04');
  assert.equal(mdThreads[1].title, 'Retrieval Evaluation Harness');
});

test('parseGemini handles Google Takeout JSON and HTML safely without DOM execution', () => {
  const takeoutJson = JSON.stringify([
    {
      title: 'Prompted Draft a formal threat model for client-side browser log parsing',
      time: '2026-04-02T09:10:00Z',
      safeHtmlItem: [{ html: '<p>Start by enumerating untrusted file inputs and DOM sinks.</p>' }],
    },
    {
      title: 'Prompted Add strict token budgeting so summaries stay under 20k tokens',
      time: '2026-04-02T09:35:00Z',
      safeHtmlItem: [{ html: '<p>Score threads by depth and truncate excerpts cleanly.</p>' }],
    },
  ]);

  const jsonThreads = parseGemini(takeoutJson, 'MyActivity.json');
  assert.equal(jsonThreads.length, 1);
  assert.equal(jsonThreads[0].userMessageCount, 2);
  assert.equal(jsonThreads[0].date, '2026-04-02');

  const takeoutHtml = `<html><body><script>alert("xss")</script>
    <div class="content-cell">Prompted Evaluate latency benchmarks for streaming JSON parsers in Node 22<br>May 18, 2026, 4:12:00 PM UTC</div>
  </body></html>`;

  const htmlThreads = parseGemini(takeoutHtml, 'MyActivity.html');
  assert.equal(htmlThreads.length, 1);
  assert.equal(htmlThreads[0].date, '2026-05-18');
  assert.doesNotMatch(htmlThreads[0].samplePrompts[0], /alert|script/i);
});

test('buildSynthesisPayload filters by project keywords and enforces token budget', () => {
  const files: UploadedSourceFile[] = [
    {
      source: 'chatgpt',
      fileName: 'conversations.json',
      fileSizeBytes: 5000,
      rawThreadCount: 3,
      meaningfulThreadCount: 3,
      threads: [
        {
          id: 't1',
          source: 'chatgpt',
          title: 'Vector Index Quantization',
          date: '2026-02-12',
          monthKey: '2026-02',
          messageCount: 18,
          userMessageCount: 9,
          charCount: 14000,
          samplePrompts: ['Benchmark product quantization recall loss on 1M embeddings.'],
        },
        {
          id: 't2',
          source: 'chatgpt',
          title: 'Sourdough Hydration Ratios',
          date: '2026-02-14',
          monthKey: '2026-02',
          messageCount: 6,
          userMessageCount: 3,
          charCount: 2500,
          samplePrompts: ['Adjust bulk fermentation schedule for 78% hydration country loaf.'],
        },
        {
          id: 't3',
          source: 'chatgpt',
          title: 'Vector Search Reranker Pipeline',
          date: '2026-05-22',
          monthKey: '2026-05',
          messageCount: 24,
          userMessageCount: 12,
          charCount: 21000,
          samplePrompts: ['Compare cross-encoder reranking latency with batch size 16.'],
        },
      ],
    },
  ];

  const { payload, metrics } = buildSynthesisPayload(files, {
    scope: 'project',
    projectQuery: 'Vector',
    linkedinUrl: 'linkedin.com/in/quiet-builder',
    maxChars: 8000,
  });

  assert.equal(metrics.matched_threads, 2);
  assert.equal(payload.threads.length, 2);
  assert.equal(payload.linkedinUrl, 'https://linkedin.com/in/quiet-builder');
  assert.ok(JSON.stringify(payload).length <= 8500);
});

test('buildSynthesisPayload caps large archives to ~6,000-7,000 tokens while preserving top-ranked threads', () => {
  const heavyThreads = Array.from({ length: 160 }, (_, idx) => ({
    id: `heavy-${idx}`,
    source: 'chatgpt' as const,
    title: `Deep Architecture Milestone ${idx} — Distributed Settlement Pipeline`,
    date: `2026-${String((idx % 9) + 1).padStart(2, '0')}-15`,
    monthKey: `2026-${String((idx % 9) + 1).padStart(2, '0')}`,
    messageCount: idx === 0 ? 90 : 14 + (idx % 10),
    userMessageCount: idx === 0 ? 45 : 7,
    charCount: idx === 0 ? 60_000 : 12_000,
    samplePrompts: [
      `Benchmarking multi-region reconciliation throughput and idempotent retry keys for milestone ${idx} across production clusters.`,
      `Documenting trade-offs between deterministic state machines and event-sourced ledgers for sprint review ${idx}.`,
      `Validating p99 latency drops after migrating batch workers to lock-free queues in release ${idx}.`,
    ],
  }));

  const { payload, metrics } = buildSynthesisPayload(
    [
      {
        source: 'chatgpt',
        fileName: 'huge-conversations.json',
        fileSizeBytes: 2_500_000,
        rawThreadCount: heavyThreads.length,
        meaningfulThreadCount: heavyThreads.length,
        threads: heavyThreads,
      },
    ],
    { scope: 'full_year' },
  );

  assert.equal(metrics.total_threads, 160);
  assert.ok(
    metrics.estimated_tokens <= 7000,
    `Expected <= 7000 tokens, got ${metrics.estimated_tokens}`,
  );
  assert.ok(payload.threads.length >= 12);
  assert.match(payload.threads[0].title, /Deep Architecture Milestone 0/);
});

test('validateLinkedinUrl blocks non-LinkedIn and javascript URLs', () => {
  assert.equal(validateLinkedinUrl('').valid, true);
  assert.equal(validateLinkedinUrl('https://www.linkedin.com/in/ada-lovelace').valid, true);
  assert.equal(validateLinkedinUrl('javascript:alert(1)').valid, false);
  assert.equal(validateLinkedinUrl('https://evil.example.com/in/ada').valid, false);
});

test('validateSynthesisRequest and normalizeRecapResponse enforce strict contracts', () => {
  const valid = validateSynthesisRequest({
    scope: 'full_year',
    sources: ['chatgpt', 'claude'],
    metrics: {
      total_threads: 42,
      active_months: 8,
      est_deep_work_hours: 112,
      peak_month: 'October 2026',
    },
    monthly_distribution: [{ month: '2026-10', count: 14 }],
    threads: [
      {
        source: 'chatgpt',
        title: 'Kernel Profiler',
        date: '2026-10-05',
        messages: 12,
        depth_score: 90,
        prompts: ['Profile eBPF ring buffer overhead under high syscall rates.'],
      },
    ],
  });
  assert.equal(valid.ok, true);

  const normalized = normalizeRecapResponse(
    {
      profile: {
        archetype_title: 'The Silent Architect',
        archetype_tagline: 'Shipped systems in silence.',
        scope_label: '2026 FULL YEAR',
      },
      metrics: {
        total_threads: 42,
        active_months: 8,
        est_deep_work_hours: 112,
        peak_month: 'October 2026',
      },
      slides: [
        { id: 's1', type: 'cover', polarity: 'light', eyebrow: 'cover', headline: 'Quiet Year', body: 'Body 1' },
        { id: 's2', type: 'stat', polarity: 'light', eyebrow: 'stat', headline: '112 Hours', body: 'Body 2' },
        { id: 's3', type: 'theme', polarity: 'dark', eyebrow: 'theme', headline: 'Systems Craft', body: 'Body 3' },
      ],
      standout_post: 'Short crisp post.',
    },
    { total_threads: 42, active_months: 8, est_deep_work_hours: 112, peak_month: 'October 2026' },
    '2026 FULL YEAR',
  );

  // Enforces strict 3-polarity cycle: dark -> light -> accent
  assert.equal(normalized.slides[0].polarity, 'dark');
  assert.equal(normalized.slides[1].polarity, 'light');
  assert.equal(normalized.slides[2].polarity, 'accent');
  assert.equal(normalized.slides[0].index_label, '01 / 03');
  assert.equal(normalized.slides[1].index_label, '02 / 03');
  assert.equal(normalized.slides[2].index_label, '03 / 03');
});

test('validateFeedbackRequest validates 1-5 integer ratings and sanitizes optional notes', () => {
  const validFull = validateFeedbackRequest({
    rating: 5,
    comment: '  Sharp typography and fast exports.  ',
    scope: '2026 FULL YEAR',
    timestamp: '2026-12-30T20:00:00.000Z',
  });
  assert.equal(validFull.ok, true);
  if (validFull.ok) {
    assert.equal(validFull.data.rating, 5);
    assert.equal(validFull.data.comment, 'Sharp typography and fast exports.');
    assert.equal(validFull.data.scope, '2026 FULL YEAR');
  }

  const validMinimal = validateFeedbackRequest({ rating: 3 });
  assert.equal(validMinimal.ok, true);
  if (validMinimal.ok) {
    assert.equal(validMinimal.data.rating, 3);
    assert.equal(validMinimal.data.comment, '');
    assert.equal(validMinimal.data.scope, 'UNKNOWN');
  }

  assert.equal(validateFeedbackRequest({ rating: 0 }).ok, false);
  assert.equal(validateFeedbackRequest({ rating: 6 }).ok, false);
  assert.equal(validateFeedbackRequest({ rating: 3.5 }).ok, false);
  assert.equal(validateFeedbackRequest(null).ok, false);
});

test('parseDocOrNote, parseMediaArtifact, and parseAnyAIChatExport handle multi-artifact journeys', () => {
  const mdNotes = `# Q3 Payments Launch PRD
Date: 2026-09-12
We redesigned checkout retries and cut drop-off by 18 percent across mobile web sessions.
---
# Launch Retrospective
Date: 2026-10-03
Shipped MVP on schedule after locking final Figma handoff specs with design and engineering.`;

  const docThreads = parseDocOrNote('payments-prd.md', {
    rawText: mdNotes,
    fileSizeBytes: mdNotes.length,
  });
  assert.equal(docThreads.length, 2);
  assert.equal(docThreads[0].source, 'docs');
  assert.equal(docThreads[0].category, 'docs_notes');
  assert.equal(docThreads[0].title, 'Q3 Payments Launch PRD');

  const pdfMeta = parseDocOrNote('thesis-chapter-3.pdf', {
    fileSizeBytes: 245_000,
    lastModified: Date.parse('2026-11-01T12:00:00Z'),
  });
  assert.equal(pdfMeta.length, 1);
  assert.equal(pdfMeta[0].source, 'docs');
  assert.match(pdfMeta[0].samplePrompts[0], /PDF document/i);

  const mediaThreads = parseMediaArtifact('checkout-v3-handoff.png', {
    fileSizeBytes: 180_000,
    lastModified: Date.parse('2026-10-15T12:00:00Z'),
    mediaMeta: { kind: 'image', mimeType: 'image/png', width: 1440, height: 900 },
  });
  assert.equal(mediaThreads.length, 1);
  assert.equal(mediaThreads[0].source, 'media');
  assert.equal(mediaThreads[0].category, 'design_media');
  assert.match(mediaThreads[0].samplePrompts[0], /1440×900px/);

  const claudeJson = JSON.stringify([
    {
      uuid: 'c-99',
      name: 'Research Synthesis',
      created_at: '2026-10-10T10:00:00Z',
      chat_messages: [
        { sender: 'human', text: 'Summarize methodology limitations across our three field experiments.' },
      ],
    },
  ]);
  const detected = parseAnyAIChatExport(claudeJson, 'export.json');
  assert.equal(detected.source, 'claude');
  assert.equal(detected.threads.length, 1);
});

test('validateContextUrl and validateSynthesisRequest support universal links, research scope, and output formats', () => {
  assert.equal(validateContextUrl('').valid, true);
  assert.equal(validateContextUrl('https://figma.com/file/abc123/Design-System').valid, true);
  assert.equal(validateContextUrl('github.com/quietbuilder/wrappa').valid, true);
  assert.equal(validateContextUrl('javascript:alert(1)').valid, false);
  assert.equal(validateContextUrl('http://127.0.0.1:8080/internal').valid, false);
  assert.equal(validateContextUrl('http://localhost/admin').valid, false);

  const validResearch = validateSynthesisRequest({
    scope: 'research',
    outputFormat: 'video_storyboard',
    contextUrl: 'https://github.com/quietbuilder/thesis',
    sources: ['docs', 'media', 'claude'],
    artifactCategories: ['docs_notes', 'design_media', 'ai_chats'],
    metrics: {
      total_threads: 12,
      active_months: 4,
      est_deep_work_hours: 48,
      peak_month: 'October 2026',
    },
    monthly_distribution: [{ month: '2026-10', count: 5 }],
    threads: [
      {
        source: 'docs',
        category: 'docs_notes',
        title: 'Chapter 3 Methodology Draft',
        date: '2026-10-12',
        messages: 6,
        depth_score: 74,
        prompts: ['Revised statistical controls after supervisor feedback on panel variance.'],
      },
    ],
  });
  assert.equal(validResearch.ok, true);
  if (validResearch.ok) {
    assert.equal(validResearch.data.scope, 'research');
    assert.equal(validResearch.data.outputFormat, 'video_storyboard');
    assert.equal(validResearch.data.contextUrl, 'https://github.com/quietbuilder/thesis');
  }

  const invalidFormat = validateSynthesisRequest({
    scope: 'full_year',
    outputFormat: 'powerpoint_invalid',
    sources: ['docs'],
    metrics: { total_threads: 1, active_months: 1, est_deep_work_hours: 2, peak_month: 'Recent' },
    monthly_distribution: [],
    threads: [{ source: 'docs', title: 'Note', date: '2026-10-01', messages: 1, depth_score: 10, prompts: ['Long enough note content here.'] }],
  });
  assert.equal(invalidFormat.ok, false);
});

test('slideMedia validates safe raster data URLs and auto-embeds uploaded screenshots onto the breakthrough slide', () => {
  const validPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const validJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  const validWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';

  assert.equal(isSafeRasterDataUrl(validPng), true);
  assert.equal(isSafeRasterDataUrl(validJpeg), true);
  assert.equal(isSafeRasterDataUrl(validWebp), true);
  assert.equal(isSafeRasterDataUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), false);
  assert.equal(isSafeRasterDataUrl('javascript:alert(1)'), false);
  assert.equal(isSafeRasterDataUrl('https://example.com/photo.png'), false);

  assert.equal(formatImageCaption('figma_checkout_v2.png'), 'FIGMA CHECKOUT V2');

  const uploadedFiles: UploadedSourceFile[] = [
    {
      id: 'img-1',
      source: 'media',
      category: 'design_media',
      fileName: 'dashboard_release_shot.png',
      fileSizeBytes: 20480,
      rawThreadCount: 1,
      meaningfulThreadCount: 1,
      threads: [],
      mediaMeta: {
        kind: 'image',
        mimeType: 'image/png',
        width: 1440,
        height: 900,
        dataUrl: validPng,
      },
    },
    {
      id: 'svg-blocked',
      source: 'media',
      category: 'design_media',
      fileName: 'malicious.svg',
      fileSizeBytes: 512,
      rawThreadCount: 1,
      meaningfulThreadCount: 1,
      threads: [],
      mediaMeta: {
        kind: 'image',
        mimeType: 'image/svg+xml',
        dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      },
    },
  ];

  const assets = extractUploadedImages(uploadedFiles);
  assert.equal(assets.length, 1);
  assert.equal(assets[0].name, 'dashboard_release_shot.png');
  assert.equal(assets[0].caption, 'DASHBOARD RELEASE SHOT');

  const slides: QuietWrappedSlide[] = [
    {
      id: 's1',
      index_label: '01/06',
      type: 'cover',
      eyebrow: 'WRAPPA',
      headline: 'You shipped.',
      body: 'Overview',
      polarity: 'dark',
    },
    {
      id: 's4',
      index_label: '04/06',
      type: 'breakthrough',
      eyebrow: 'BREAKTHROUGH',
      headline: 'Zero-latency sync.',
      body: 'Rebuilt pipeline.',
      polarity: 'light',
    },
  ];

  const enriched = attachInitialSlideImages(slides, assets);
  assert.equal(enriched[0].image_url, undefined);
  assert.equal(enriched[1].image_url, validPng);
  assert.equal(enriched[1].image_caption, 'DASHBOARD RELEASE SHOT');
});

test('interviewContext passes cleanly through buildSynthesisPayload and validateSynthesisRequest with length clamping', () => {
  const uploaded: UploadedSourceFile[] = [
    {
      id: 'doc-1',
      source: 'docs',
      category: 'docs_notes',
      fileName: 'launch-notes.md',
      fileSizeBytes: 1200,
      rawThreadCount: 1,
      meaningfulThreadCount: 1,
      threads: [
        {
          id: 't-1',
          source: 'docs',
          category: 'docs_notes',
          title: 'Launch Architecture Notes',
          date: '2026-10-12',
          monthKey: '2026-10',
          messageCount: 4,
          userMessageCount: 4,
          charCount: 320,
          samplePrompts: ['Finalized zero-downtime migration plan for the checkout ledger.'],
        },
      ],
    },
  ];

  const longHighlight = 'Shoutout to Elena and Marcus. '.repeat(25);
  const { payload } = buildSynthesisPayload(uploaded, {
    scope: 'project',
    projectQuery: 'Checkout Ledger',
    outputFormat: 'slides',
    interviewContext: {
      role: '  Lead PM & Solo Builder  ',
      proudestMoment: '  Shipped zero-downtime ledger cutover in 6 weeks.  ',
      highlights: longHighlight,
    },
  });

  assert.equal(payload.interviewContext?.role, 'Lead PM & Solo Builder');
  assert.equal(
    payload.interviewContext?.proudestMoment,
    'Shipped zero-downtime ledger cutover in 6 weeks.',
  );
  assert.equal((payload.interviewContext?.highlights?.length ?? 0) <= 400, true);

  const validated = validateSynthesisRequest(payload);
  assert.equal(validated.ok, true);
  if (validated.ok) {
    assert.equal(validated.data.interviewContext?.role, 'Lead PM & Solo Builder');
    assert.equal(
      validated.data.interviewContext?.proudestMoment,
      'Shipped zero-downtime ledger cutover in 6 weeks.',
    );
    assert.equal((validated.data.interviewContext?.highlights?.length ?? 0) <= 400, true);
  }
});

test('parseWhatsApp parses both bracket and dash formats, extracts participants, counts, and key milestones', () => {
  const bracketExport = [
    '\u200e[10/14/26, 9:12:04\u202fAM] Maya Lin: Messages and calls are end-to-end encrypted',
    '[10/14/26, 9:15:22 AM] Maya Lin: Shipped v2 checkout migration to staging and ran full regression suite.',
    'All 42 payment edge cases passed on the first run.',
    '[10/14/26, 9:16:01 AM] Alex Chen: <Media omitted>',
    '[10/14/26, 9:18:45 AM] Alex Chen: Amazing! Decided to lock the Figma handoff specs before Friday launch.',
    '[11/02/26, 4:30:10 PM] Maya Lin: Launched production cutover with zero downtime across 18k active users.',
  ].join('\n');

  const detectedBracket = parseAnyAIChatExport(bracketExport, 'WhatsApp Chat with Launch Team.txt');
  assert.equal(detectedBracket.source, 'whatsapp');
  assert.equal(detectedBracket.threads.length, 2);
  assert.equal(detectedBracket.threads[0].monthKey, '2026-10');
  assert.equal(detectedBracket.threads[0].messageCount, 2);
  assert.match(detectedBracket.threads[0].samplePrompts[0], /Maya Lin \(1 msg\)/);
  assert.match(detectedBracket.threads[0].samplePrompts[0], /Alex Chen \(1 msg\)/);
  assert.ok(
    detectedBracket.threads[0].samplePrompts.some((p) =>
      p.includes('All 42 payment edge cases passed'),
    ),
  );
  assert.equal(detectedBracket.threads[1].monthKey, '2026-11');
  assert.ok(
    detectedBracket.threads[1].samplePrompts.some((p) =>
      p.includes('Launched production cutover'),
    ),
  );

  const dashExport = [
    '14/10/2026, 09:15 - Priya Nair: Completed thesis methodology benchmark with 94% precision.',
    '14/10/2026, 09:18 - Dr. Patel: Approved chapter 3 revisions for final committee submission.',
  ].join('\n');

  const dashThreads = parseWhatsApp(dashExport, 'thesis-group.txt');
  assert.equal(dashThreads.length, 1);
  assert.equal(dashThreads[0].date, '2026-10-14');
  assert.equal(dashThreads[0].messageCount, 2);
  assert.match(dashThreads[0].samplePrompts[0], /Priya Nair/);
  assert.match(dashThreads[0].samplePrompts[0], /Dr\. Patel/);
});

test('parseSlack parses Slack channel JSON exports, extracts participants, milestones, and passes schema validation', () => {
  const slackExport = JSON.stringify([
    {
      type: 'message',
      subtype: 'channel_join',
      text: '<@U01> has joined the channel',
      ts: '1759500000.000100',
      user: 'U01',
    },
    {
      type: 'message',
      text: 'Merged <https://github.com/team/app/pull/412|PR #412> and deployed the zero-latency sync engine to prod!',
      ts: '1759586400.000200',
      user: 'U01',
      user_profile: { display_name: 'Elena Park', real_name: 'Elena Park' },
      reply_count: 4,
    },
    {
      type: 'message',
      text: 'Finalized the Q4 onboarding redesign handoff in Figma after testing with 12 beta users.',
      ts: '1759672800.000300',
      user: 'U02',
      user_profile: { real_name: 'Marcus Reid' },
    },
    {
      type: 'message',
      text: 'nice!',
      ts: '1759672900.000400',
      user: 'U01',
      user_profile: { display_name: 'Elena Park' },
    },
  ]);

  const detected = parseAnyAIChatExport(slackExport, 'eng-launch-channel.json');
  assert.equal(detected.source, 'slack');
  assert.equal(detected.threads.length, 1);
  assert.equal(detected.threads[0].messageCount, 3);
  assert.match(detected.threads[0].samplePrompts[0], /Elena Park \(2 msgs\)/);
  assert.match(detected.threads[0].samplePrompts[0], /Marcus Reid \(1 msg\)/);
  assert.ok(
    detected.threads[0].samplePrompts.some(
      (p) => p.includes('PR #412') && p.includes('zero-latency sync engine'),
    ),
  );

  // Confirm direct parseSlack + synthesis payload validation accept slack & whatsapp sources
  const directSlack = parseSlack(slackExport, 'eng-launch-channel.json');
  const { payload } = buildSynthesisPayload(
    [
      {
        id: 'slack-1',
        source: 'slack',
        category: 'ai_chats',
        fileName: 'eng-launch-channel.json',
        fileSizeBytes: slackExport.length,
        rawThreadCount: directSlack.length,
        meaningfulThreadCount: directSlack.length,
        threads: directSlack,
      },
    ],
    { scope: 'project', projectQuery: 'sync engine' },
  );
  const validated = validateSynthesisRequest(payload);
  assert.equal(validated.ok, true);
  if (validated.ok) {
    assert.deepEqual(validated.data.sources, ['slack']);
  }
});
