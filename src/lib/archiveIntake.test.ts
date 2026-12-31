import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  ARCHIVE_LIMITS,
  classifyArchiveFile,
  extractZipArchive,
  isZipFile,
  shouldIgnoreArchivePath,
} from './archiveIntake';
import { buildSynthesisPayload } from './parsers';
import { extractUploadedImages } from './slideMedia';
import { validateSynthesisRequest } from '../../api/synthesize';

// Minimal valid 1x1 PNG binary
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=';
const TINY_PNG_BYTES = Uint8Array.from(Buffer.from(TINY_PNG_BASE64, 'base64'));

test('shouldIgnoreArchivePath filters system, hidden, build, and traversal paths cleanly', () => {
  const ignored = [
    'node_modules/react/index.js',
    'my-app/node_modules/pkg/readme.md',
    '.git/HEAD',
    'project/.git/config',
    '__MACOSX/project/._notes.md',
    '.DS_Store',
    'project/.DS_Store',
    'dist/bundle.js',
    'project/build/output.txt',
    '../../etc/passwd',
    '/absolute/path/notes.md',
    'project/.env',
    'package-lock.json',
  ];
  for (const p of ignored) {
    assert.equal(shouldIgnoreArchivePath(p), true, `Expected "${p}" to be ignored`);
  }

  const kept = [
    'docs/prd-v2.md',
    'my-project/notes/sprint-retro.txt',
    'chats/whatsapp-launch.txt',
    'slack/product-channel.json',
    'screens/checkout-hero.png',
    'slides/deck.pdf',
  ];
  for (const p of kept) {
    assert.equal(shouldIgnoreArchivePath(p), false, `Expected "${p}" to be kept`);
  }
});

test('isZipFile and classifyArchiveFile accurately categorize supported formats', () => {
  assert.equal(isZipFile({ name: 'atlas-export.zip' }), true);
  assert.equal(isZipFile({ name: 'ARCHIVE.ZIP', type: '' }), true);
  assert.equal(isZipFile({ name: 'notes.md', type: 'text/markdown' }), false);

  assert.equal(classifyArchiveFile('hero.png'), 'image');
  assert.equal(classifyArchiveFile('mockup.WEBP'), 'image');
  assert.equal(classifyArchiveFile('prd.md'), 'text_or_json');
  assert.equal(classifyArchiveFile('conversations.json'), 'text_or_json');
  assert.equal(classifyArchiveFile('thesis.pdf'), 'binary_doc');
  assert.equal(classifyArchiveFile('spec.docx'), 'binary_doc');
  assert.equal(classifyArchiveFile('binary.exe'), 'unsupported');
});

test('extractZipArchive unzips docs, WhatsApp chats, and images while ignoring noise and feeding synthesis + slide image slots', async () => {
  const zip = new JSZip();
  zip.file('project/node_modules/lib/readme.md', '# Should be ignored completely');
  zip.file('project/.git/config', '[core]\nrepositoryformatversion = 0');
  zip.file('__MACOSX/project/._prd.md', 'resource fork junk');
  zip.file('project/.DS_Store', 'junk');
  zip.file('project/dist/app.txt', 'build output junk');
  zip.file(
    'project/docs/roadmap.md',
    '# Payments v2 Architecture\n2026-09-14\n\nRebuilt the checkout reconciliation pipeline to eliminate duplicate retries and cut p99 latency by 58 percent across production traffic.',
  );
  zip.file(
    'project/chats/team-whatsapp.txt',
    '[09/15/2026, 10:12:00] Maya: We just deployed the new ledger worker to staging and load tests passed.\n[09/15/2026, 10:15:00] Alex: Shipped the final migration milestone with zero downtime for 14k merchants.',
  );
  zip.file('project/screens/checkout-v2.png', TINY_PNG_BYTES);

  const zipBytes = await zip.generateAsync({ type: 'uint8array' });
  const progressEvents: number[] = [];

  const result = await extractZipArchive(zipBytes, 'payments-v2-export.zip', {
    maxArtifactSlots: 6,
    onProgress: (info) => progressEvents.push(info.current),
  });

  assert.equal(result.ignoredCount, 5);
  assert.equal(result.extractedFileCount, 3);
  assert.equal(result.extractedImageCount, 1);
  assert.ok(progressEvents.length >= 3);

  // Should include chat bundle, docs bundle, and embedded raster image artifact
  assert.equal(result.artifacts.length, 3);
  const images = extractUploadedImages(result.artifacts);
  assert.equal(images.length, 1);
  assert.equal(images[0].name, 'checkout-v2.png');
  assert.ok(images[0].dataUrl.startsWith('data:image/png;base64,'));

  // Verify the extracted artifacts feed directly into buildSynthesisPayload + server validateSynthesisRequest
  const { payload } = buildSynthesisPayload(result.artifacts, {
    scope: 'project',
    projectQuery: 'Payments v2',
    language: 'en',
  });
  const validated = validateSynthesisRequest(payload);
  assert.equal(validated.ok, true, validated.ok ? '' : validated.error);
});

test('extractZipArchive enforces MAX_FILES cap cleanly without throwing', async () => {
  const zip = new JSZip();
  for (let i = 0; i < ARCHIVE_LIMITS.MAX_FILES + 12; i++) {
    zip.file(
      `notes/day-${String(i).padStart(3, '0')}.md`,
      `# Sprint Log ${i}\n\nDocumented architecture iteration number ${i} and benchmarked database query throughput.`,
    );
  }
  const zipBytes = await zip.generateAsync({ type: 'uint8array' });
  const result = await extractZipArchive(zipBytes, 'large-folder.zip');

  assert.equal(result.cappedByFileLimit, true);
  assert.equal(result.extractedFileCount, ARCHIVE_LIMITS.MAX_FILES);
  assert.ok(result.notice && result.notice.includes(String(ARCHIVE_LIMITS.MAX_FILES)));
  assert.equal(result.artifacts.length, 1);
});
