import JSZip from 'jszip';
import type {
  ArtifactCategory,
  ArtifactSourceId,
  MediaMetadata,
  ParsedThread,
  UploadedSourceFile,
} from '../types/quietwrapped';
import {
  parseAnyAIChatExport,
  parseDocOrNote,
  parseMediaArtifact,
} from './parsers';
import { isSafeRasterDataUrl } from './slideMedia';

export const ARCHIVE_LIMITS = {
  MAX_FILES: 40,
  MAX_SINGLE_FILE_BYTES: 12 * 1024 * 1024, // 12 MB per extracted file
  MAX_TOTAL_UNCOMPRESSED_BYTES: 60 * 1024 * 1024, // 60 MB cumulative cap (zip-bomb guard)
  MAX_TEXT_FILE_BYTES: 4 * 1024 * 1024, // 4 MB max string read per text/json file
  MAX_IMAGES_PER_BATCH: 3,
  MAX_THREADS_PER_BUNDLE: 80,
} as const;

const IGNORED_PATH_SEGMENTS = new Set([
  'node_modules',
  '.git',
  '__macosx',
  '.ds_store',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.cache',
  '.venv',
  'venv',
  'coverage',
  '.turbo',
  '.vercel',
  '.idea',
  '.vscode',
  'thumbs.db',
  'desktop.ini',
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lock',
  'bun.lockb',
]);

const IMAGE_MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

export type ArchiveFileKind = 'image' | 'text_or_json' | 'binary_doc' | 'unsupported';

export interface ArchiveProgressInfo {
  phase: 'unzip' | 'folder';
  current: number;
  total: number;
  fileName: string;
}

export interface ExtractedArchiveResult {
  artifacts: UploadedSourceFile[];
  extractedFileCount: number;
  extractedImageCount: number;
  ignoredCount: number;
  unsupportedCount: number;
  cappedByFileLimit: boolean;
  cappedBySizeLimit: boolean;
  notice?: string;
}

export function isZipFile(file: { name: string; type?: string }): boolean {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.zip')) return true;
  const mime = (file.type ?? '').toLowerCase();
  return (
    mime === 'application/zip' ||
    mime === 'application/x-zip-compressed' ||
    mime === 'multipart/x-zip'
  );
}

/**
 * Normalize an archive/folder relative path and return true if it should be ignored
 * (path traversal, hidden dotfiles/folders, node_modules, .git, __MACOSX, dist, build, etc.).
 */
export function shouldIgnoreArchivePath(rawPath: string): boolean {
  if (!rawPath || typeof rawPath !== 'string') return true;
  const normalized = rawPath.replace(/\\/g, '/').trim();
  if (!normalized || normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) {
    return true;
  }

  const trimmed = normalized.replace(/^(?:\.\/)+/, '').replace(/\/+$/, '');
  if (!trimmed) return true;

  const segments = trimmed.split('/').filter(Boolean);
  if (segments.length === 0) return true;

  for (const segment of segments) {
    if (segment === '.' || segment === '..') return true;
    const lower = segment.toLowerCase();
    if (IGNORED_PATH_SEGMENTS.has(lower)) return true;
    // Ignore hidden files and hidden directories (.env, .DS_Store, ._resourceFork, .git, etc.)
    if (segment.startsWith('.')) return true;
  }

  return false;
}

export function getSafeBaseName(rawPath: string): string {
  const cleaned = rawPath.replace(/\\/g, '/').replace(/\/+$/, '');
  const parts = cleaned.split('/').filter(Boolean);
  const base = parts[parts.length - 1] ?? 'artifact';
  return base.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 120) || 'artifact';
}

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx <= 0 || idx === fileName.length - 1) return '';
  return fileName.slice(idx).toLowerCase();
}

export function classifyArchiveFile(fileName: string): ArchiveFileKind {
  const ext = getFileExtension(fileName);
  if (ext in IMAGE_MIME_BY_EXT) return 'image';
  if (
    ext === '.json' ||
    ext === '.md' ||
    ext === '.markdown' ||
    ext === '.txt' ||
    ext === '.csv' ||
    ext === '.html' ||
    ext === '.htm'
  ) {
    return 'text_or_json';
  }
  if (ext === '.pdf' || ext === '.docx') {
    return 'binary_doc';
  }
  return 'unsupported';
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function readImageDimensions(
  src: string,
): Promise<{ width?: number; height?: number }> {
  if (typeof window === 'undefined' || typeof window.Image === 'undefined') {
    return {};
  }
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({});
    img.src = src;
  });
}

async function buildImageArtifact(
  baseName: string,
  bytes: Uint8Array,
  lastModified: number,
  prefixId: string,
): Promise<UploadedSourceFile | null> {
  const ext = getFileExtension(baseName);
  const mimeType = IMAGE_MIME_BY_EXT[ext] ?? 'image/png';
  const base64 = uint8ArrayToBase64(bytes);
  const dataUrl = `data:${mimeType};base64,${base64}`;
  if (!isSafeRasterDataUrl(dataUrl)) {
    return null;
  }

  let previewUrl: string | undefined = dataUrl;
  if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    try {
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      previewUrl = URL.createObjectURL(new Blob([copy], { type: mimeType }));
    } catch {
      previewUrl = dataUrl;
    }
  }

  const dims = await readImageDimensions(dataUrl);
  const mediaMeta: MediaMetadata = {
    kind: 'image',
    mimeType,
    width: dims.width,
    height: dims.height,
    previewUrl,
    dataUrl,
  };

  const threads = parseMediaArtifact(baseName, {
    fileSizeBytes: bytes.byteLength,
    lastModified,
    mediaMeta,
  });

  return {
    id: `${prefixId}-img-${baseName}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source: 'media',
    category: 'design_media',
    fileName: baseName,
    fileSizeBytes: bytes.byteLength,
    rawThreadCount: threads.length,
    meaningfulThreadCount: threads.length,
    threads,
    mediaMeta,
  };
}

function looksLikeChatExportText(rawText: string, fileName: string): boolean {
  const ext = getFileExtension(fileName);
  const trimmed = rawText.trim();
  if (!trimmed) return false;

  if (ext === '.json') return true;
  if (ext === '.html' || ext === '.htm') {
    return /Prompted\s+/i.test(trimmed.slice(0, 4000));
  }
  if (ext === '.txt') {
    const sampleLines = trimmed.split(/\r?\n/).slice(0, 30);
    let waMatches = 0;
    for (const line of sampleLines) {
      const clean = line.replace(/[\ufeff\u200e\u200f\u202a-\u202e]/g, '').trim();
      if (
        /^\[?\d{1,4}[./-]\d{1,2}[./-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?\]?\s*(?:[-–—]\s+)?[^:\n]{1,80}:/.test(
          clean,
        )
      ) {
        waMatches++;
        if (waMatches >= 2) return true;
      }
    }
  }
  return false;
}

function parseSingleTextOrJsonEntry(
  baseName: string,
  rawText: string,
  fileSizeBytes: number,
  lastModified: number,
): { bucket: 'chat' | 'doc'; source: ArtifactSourceId; threads: ParsedThread[] } {
  const ext = getFileExtension(baseName);

  if (looksLikeChatExportText(rawText, baseName)) {
    try {
      const parsedChat = parseAnyAIChatExport(rawText, baseName);
      const meaningful = parsedChat.threads.filter((t) => t.samplePrompts.length > 0);
      if (meaningful.length > 0) {
        return {
          bucket: 'chat',
          source: parsedChat.source,
          threads: meaningful,
        };
      }
    } catch {
      // Fall through to doc parser for non-chat JSON/HTML/TXT files
    }
  }

  if (ext === '.json') {
    // Generic JSON config/data file: keep a compact doc summary if it looks substantive
    const trimmed = rawText.trim();
    if (trimmed.length < 24) {
      return { bucket: 'doc', source: 'docs', threads: [] };
    }
    const threads = parseDocOrNote(baseName, {
      fileSizeBytes,
      lastModified,
    });
    return { bucket: 'doc', source: 'docs', threads };
  }

  const threads = parseDocOrNote(baseName, {
    rawText,
    fileSizeBytes,
    lastModified,
  });
  return { bucket: 'doc', source: 'docs', threads };
}

function pickDominantSource(threads: ParsedThread[], fallback: ArtifactSourceId): ArtifactSourceId {
  const counts = new Map<ArtifactSourceId, number>();
  for (const t of threads) {
    counts.set(t.source, (counts.get(t.source) ?? 0) + 1);
  }
  let best = fallback;
  let max = 0;
  for (const [src, count] of counts) {
    if (count > max) {
      max = count;
      best = src;
    }
  }
  return best;
}

interface CandidateEntry {
  relativePath: string;
  baseName: string;
  kind: Exclude<ArchiveFileKind, 'unsupported'>;
  estimatedSize: number;
  lastModified: number;
  readText: () => Promise<string>;
  readBytes: () => Promise<Uint8Array>;
}

async function processCandidateEntries(
  candidates: CandidateEntry[],
  batchLabel: string,
  phase: 'unzip' | 'folder',
  options: {
    maxArtifactSlots?: number;
    ignoredCount: number;
    unsupportedCount: number;
    onProgress?: (info: ArchiveProgressInfo) => void;
  },
): Promise<ExtractedArchiveResult> {
  const maxSlots = Math.max(1, options.maxArtifactSlots ?? 6);
  const cappedByFileLimit = candidates.length > ARCHIVE_LIMITS.MAX_FILES;
  const activeCandidates = candidates.slice(0, ARCHIVE_LIMITS.MAX_FILES);

  let cumulativeBytes = 0;
  let cappedBySizeLimit = false;
  let extractedFileCount = 0;

  const chatThreads: ParsedThread[] = [];
  let chatFilesCount = 0;
  let chatBytes = 0;

  const docThreads: ParsedThread[] = [];
  let docFilesCount = 0;
  let docBytes = 0;

  const imageArtifacts: UploadedSourceFile[] = [];

  for (let i = 0; i < activeCandidates.length; i++) {
    const entry = activeCandidates[i];
    options.onProgress?.({
      phase,
      current: i + 1,
      total: activeCandidates.length,
      fileName: entry.baseName,
    });

    if (entry.estimatedSize > ARCHIVE_LIMITS.MAX_SINGLE_FILE_BYTES) {
      cappedBySizeLimit = true;
      continue;
    }

    if (cumulativeBytes + entry.estimatedSize > ARCHIVE_LIMITS.MAX_TOTAL_UNCOMPRESSED_BYTES) {
      cappedBySizeLimit = true;
      break;
    }

    if (entry.kind === 'image') {
      if (imageArtifacts.length >= ARCHIVE_LIMITS.MAX_IMAGES_PER_BATCH) {
        continue;
      }
      const bytes = await entry.readBytes();
      if (bytes.byteLength > ARCHIVE_LIMITS.MAX_SINGLE_FILE_BYTES) {
        cappedBySizeLimit = true;
        continue;
      }
      if (cumulativeBytes + bytes.byteLength > ARCHIVE_LIMITS.MAX_TOTAL_UNCOMPRESSED_BYTES) {
        cappedBySizeLimit = true;
        break;
      }
      cumulativeBytes += bytes.byteLength;
      const imgArtifact = await buildImageArtifact(
        entry.baseName,
        bytes,
        entry.lastModified,
        phase,
      );
      if (imgArtifact) {
        imageArtifacts.push(imgArtifact);
        extractedFileCount++;
      }
      continue;
    }

    if (entry.kind === 'binary_doc') {
      const sizeBytes = Math.max(1024, entry.estimatedSize || 1024);
      cumulativeBytes += Math.min(sizeBytes, ARCHIVE_LIMITS.MAX_SINGLE_FILE_BYTES);
      const threads = parseDocOrNote(entry.baseName, {
        fileSizeBytes: sizeBytes,
        lastModified: entry.lastModified,
      });
      if (threads.length > 0) {
        docThreads.push(...threads);
        docFilesCount++;
        docBytes += sizeBytes;
        extractedFileCount++;
      }
      continue;
    }

    // text_or_json
    const rawText = await entry.readText();
    const byteLen = rawText.length;
    if (byteLen > ARCHIVE_LIMITS.MAX_TEXT_FILE_BYTES) {
      cappedBySizeLimit = true;
      continue;
    }
    if (cumulativeBytes + byteLen > ARCHIVE_LIMITS.MAX_TOTAL_UNCOMPRESSED_BYTES) {
      cappedBySizeLimit = true;
      break;
    }
    cumulativeBytes += byteLen;

    const parsed = parseSingleTextOrJsonEntry(
      entry.baseName,
      rawText,
      byteLen,
      entry.lastModified,
    );
    if (parsed.threads.length > 0) {
      extractedFileCount++;
      if (parsed.bucket === 'chat') {
        chatThreads.push(...parsed.threads);
        chatFilesCount++;
        chatBytes += byteLen;
      } else {
        docThreads.push(...parsed.threads);
        docFilesCount++;
        docBytes += byteLen;
      }
    }
  }

  const artifacts: UploadedSourceFile[] = [];
  const hasChats = chatThreads.length > 0;
  const hasDocs = docThreads.length > 0;
  const nowId = `${phase}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  // Reserve space for at least 1 text/doc bundle if present, plus extracted images
  if (hasChats && hasDocs && maxSlots >= 2) {
    const trimmedChats = chatThreads.slice(0, ARCHIVE_LIMITS.MAX_THREADS_PER_BUNDLE);
    const trimmedDocs = docThreads.slice(0, ARCHIVE_LIMITS.MAX_THREADS_PER_BUNDLE);

    artifacts.push({
      id: `${nowId}-chats`,
      source: pickDominantSource(trimmedChats, 'claude'),
      category: 'ai_chats',
      fileName: `${batchLabel} · Chats (${chatFilesCount} ${chatFilesCount === 1 ? 'file' : 'files'})`,
      fileSizeBytes: chatBytes,
      rawThreadCount: chatThreads.length,
      meaningfulThreadCount: trimmedChats.length,
      threads: trimmedChats,
    });
    artifacts.push({
      id: `${nowId}-docs`,
      source: 'docs',
      category: 'docs_notes',
      fileName: `${batchLabel} · Docs (${docFilesCount} ${docFilesCount === 1 ? 'file' : 'files'})`,
      fileSizeBytes: docBytes,
      rawThreadCount: docThreads.length,
      meaningfulThreadCount: trimmedDocs.length,
      threads: trimmedDocs,
    });
  } else if (hasChats || hasDocs) {
    const combined = [...chatThreads, ...docThreads].slice(0, ARCHIVE_LIMITS.MAX_THREADS_PER_BUNDLE);
    const totalFiles = chatFilesCount + docFilesCount;
    const isChatDominant = chatThreads.length >= docThreads.length && chatThreads.length > 0;
    const category: ArtifactCategory = isChatDominant ? 'ai_chats' : 'docs_notes';
    const source: ArtifactSourceId = isChatDominant
      ? pickDominantSource(chatThreads, 'claude')
      : 'docs';

    artifacts.push({
      id: `${nowId}-bundle`,
      source,
      category,
      fileName: `${batchLabel} (${totalFiles} ${totalFiles === 1 ? 'file' : 'files'})`,
      fileSizeBytes: chatBytes + docBytes,
      rawThreadCount: chatThreads.length + docThreads.length,
      meaningfulThreadCount: combined.length,
      threads: combined,
    });
  }

  for (const img of imageArtifacts) {
    if (artifacts.length >= maxSlots) break;
    artifacts.push(img);
  }

  const noticeParts: string[] = [];
  if (cappedByFileLimit) {
    noticeParts.push(
      `Loaded first ${ARCHIVE_LIMITS.MAX_FILES} supported files to stay within browser & synthesis limits.`,
    );
  }
  if (cappedBySizeLimit) {
    noticeParts.push('Skipped oversized files exceeding browser safety caps.');
  }

  return {
    artifacts,
    extractedFileCount,
    extractedImageCount: Math.min(
      imageArtifacts.length,
      artifacts.filter((a) => a.mediaMeta?.kind === 'image').length,
    ),
    ignoredCount: options.ignoredCount,
    unsupportedCount: options.unsupportedCount,
    cappedByFileLimit,
    cappedBySizeLimit,
    notice: noticeParts.length > 0 ? noticeParts.join(' ') : undefined,
  };
}

/**
 * Extract supported project docs, chats, and raster images from a `.zip` archive
 * strictly client-side in browser memory using JSZip.
 */
export async function extractZipArchive(
  data: ArrayBuffer | Uint8Array | Blob | File,
  archiveName: string,
  options: {
    maxArtifactSlots?: number;
    onProgress?: (info: ArchiveProgressInfo) => void;
  } = {},
): Promise<ExtractedArchiveResult> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new Error(`Could not unzip "${archiveName}". Make sure it is a valid .zip archive.`);
  }

  const candidates: CandidateEntry[] = [];
  let ignoredCount = 0;
  let unsupportedCount = 0;

  const entries = Object.values(zip.files);
  for (const entry of entries) {
    if (entry.dir) continue;
    if (shouldIgnoreArchivePath(entry.name)) {
      ignoredCount++;
      continue;
    }

    const baseName = getSafeBaseName(entry.name);
    const kind = classifyArchiveFile(baseName);
    if (kind === 'unsupported') {
      unsupportedCount++;
      continue;
    }

    // JSZip stores uncompressed size on internal _data when available
    const rawMeta = (entry as unknown as { _data?: { uncompressedSize?: number } })._data;
    const estimatedSize =
      typeof rawMeta?.uncompressedSize === 'number' && Number.isFinite(rawMeta.uncompressedSize)
        ? rawMeta.uncompressedSize
        : 0;

    candidates.push({
      relativePath: entry.name,
      baseName,
      kind,
      estimatedSize,
      lastModified: entry.date ? entry.date.getTime() : Date.now(),
      readText: () => entry.async('string'),
      readBytes: () => entry.async('uint8array'),
    });
  }

  // Prioritize docs/chats first, then images so large screenshot folders never crowd out text docs
  candidates.sort((a, b) => {
    const rank = (k: CandidateEntry['kind']) =>
      k === 'text_or_json' ? 0 : k === 'binary_doc' ? 1 : 2;
    return rank(a.kind) - rank(b.kind) || a.relativePath.localeCompare(b.relativePath);
  });

  const cleanArchiveLabel = getSafeBaseName(archiveName);
  return processCandidateEntries(candidates, cleanArchiveLabel, 'unzip', {
    maxArtifactSlots: options.maxArtifactSlots,
    ignoredCount,
    unsupportedCount,
    onProgress: options.onProgress,
  });
}

/**
 * Filter and parse a browser folder selection (`<input type="file" webkitdirectory directory multiple />`)
 * strictly in browser memory with identical noise filtering & safety caps.
 */
export async function processFolderFiles(
  fileList: FileList | File[],
  options: {
    maxArtifactSlots?: number;
    onProgress?: (info: ArchiveProgressInfo) => void;
  } = {},
): Promise<ExtractedArchiveResult> {
  const files = Array.from(fileList);
  const candidates: CandidateEntry[] = [];
  let ignoredCount = 0;
  let unsupportedCount = 0;
  let rootFolderName = 'Project Folder';

  for (const file of files) {
    const relPath =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath?.trim() || file.name;

    if (rootFolderName === 'Project Folder' && relPath.includes('/')) {
      const firstSeg = relPath.split('/')[0]?.trim();
      if (firstSeg && !firstSeg.startsWith('.')) {
        rootFolderName = `${firstSeg}/`;
      }
    }

    if (shouldIgnoreArchivePath(relPath)) {
      ignoredCount++;
      continue;
    }

    const baseName = getSafeBaseName(relPath);
    const kind = classifyArchiveFile(baseName);
    if (kind === 'unsupported') {
      unsupportedCount++;
      continue;
    }

    candidates.push({
      relativePath: relPath,
      baseName,
      kind,
      estimatedSize: file.size,
      lastModified: file.lastModified || Date.now(),
      readText: () => file.text(),
      readBytes: async () => new Uint8Array(await file.arrayBuffer()),
    });
  }

  candidates.sort((a, b) => {
    const rank = (k: CandidateEntry['kind']) =>
      k === 'text_or_json' ? 0 : k === 'binary_doc' ? 1 : 2;
    return rank(a.kind) - rank(b.kind) || a.relativePath.localeCompare(b.relativePath);
  });

  return processCandidateEntries(candidates, rootFolderName, 'folder', {
    maxArtifactSlots: options.maxArtifactSlots,
    ignoredCount,
    unsupportedCount,
    onProgress: options.onProgress,
  });
}
