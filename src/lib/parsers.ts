import type {
  AISourceId,
  AppLanguage,
  ArtifactCategory,
  ArtifactSourceId,
  ChatSourceId,
  CompactThreadSummary,
  ComputedMetrics,
  InterviewContext,
  MediaMetadata,
  OutputFormat,
  ParsedThread,
  RecapScope,
  SynthesisRequestPayload,
  UploadedSourceFile,
} from '../types/quietwrapped';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const TRIVIAL_PATTERNS: RegExp[] = [
  /^(hi|hello|hey|yo|sup|hiya|greetings|good\s*(morning|afternoon|evening)|thanks|thank\s*you|thx|ty|ok|okay|cool|great|nice|awesome|got\s*it|sounds\s*good|yes|no|yep|nope|sure|test|testing|ping|hello\s*there)[!.?\s]*$/i,
  /^(what('?s|\s+is)\s+(the\s+)?(weather|time|date|temperature)|convert\s+\d+|how\s+many\s+\w+\s+in\s+\d+|define\s+\w+|how\s+do\s+you\s+spell|translate\s+["']?.{1,30}["']?\s+to\s+\w+)/i,
];

const MAX_PAYLOAD_CHARS = 26_000; // ~6,500 tokens (keeps Gemini Flash synthesis fast, 3-6s)
const MAX_SAMPLE_PROMPTS_PER_THREAD = 3;
const MAX_PROMPT_EXCERPT_CHARS = 220;

export function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function isTrivialPrompt(rawText: string): boolean {
  const cleaned = normalizeWhitespace(rawText);
  if (cleaned.length < 15) return true;
  for (const pattern of TRIVIAL_PATTERNS) {
    if (pattern.test(cleaned)) return true;
  }
  return false;
}

export function truncateExcerpt(text: string, maxChars = MAX_PROMPT_EXCERPT_CHARS): string {
  const cleaned = normalizeWhitespace(text);
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, maxChars - 1).trimEnd()}…`;
}

function toIsoDate(value: unknown): { date: string; monthKey: string } {
  if (value === null || value === undefined || value === '') {
    return { date: '', monthKey: '' };
  }

  let parsed: Date | null = null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value < 1e12 ? value * 1000 : value;
    parsed = new Date(ms);
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const num = Number(trimmed);
      const ms = num < 1e12 ? num * 1000 : num;
      parsed = new Date(ms);
    } else {
      parsed = new Date(trimmed);
    }
  }

  if (!parsed || Number.isNaN(parsed.getTime())) {
    return { date: '', monthKey: '' };
  }

  const year = parsed.getUTCFullYear();
  if (year < 2018 || year > 2035) {
    return { date: '', monthKey: '' };
  }

  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  return {
    date: `${year}-${month}-${day}`,
    monthKey: `${year}-${month}`,
  };
}

export function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey || 'N/A';
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const monthName = MONTH_NAMES[monthIdx] ?? match[2];
  return `${monthName} ${year}`;
}

function extractTextFromContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!content || typeof content !== 'object') return '';

  const obj = content as Record<string, unknown>;
  if (typeof obj.text === 'string') return obj.text;
  if (Array.isArray(obj.parts)) {
    return obj.parts
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string') {
          return (part as Record<string, unknown>).text as string;
        }
        return '';
      })
      .filter(Boolean)
      .join(' ');
  }
  if (Array.isArray(obj.content)) {
    return obj.content
      .map((item) => extractTextFromContent(item))
      .filter(Boolean)
      .join(' ');
  }
  return '';
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function stripHtmlSafely(html: string): string {
  const withoutScripts = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ');
  const withNewlines = withoutScripts.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, '\n');
  const stripped = withNewlines.replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(stripped);
}

function collectSamplePrompts(userMessages: string[]): string[] {
  const meaningful = userMessages
    .map(normalizeWhitespace)
    .filter((msg) => !isTrivialPrompt(msg));

  if (meaningful.length === 0) return [];

  const selected: string[] = [];
  const seen = new Set<string>();

  const first = meaningful[0];
  seen.add(first.slice(0, 60).toLowerCase());
  selected.push(truncateExcerpt(first));

  const restByDepth = meaningful
    .slice(1)
    .sort((a, b) => b.length - a.length);

  for (const msg of restByDepth) {
    if (selected.length >= MAX_SAMPLE_PROMPTS_PER_THREAD) break;
    const key = msg.slice(0, 60).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    selected.push(truncateExcerpt(msg));
  }

  return selected;
}

/**
 * Parse ChatGPT `conversations.json` export.
 * Supports tree-based `mapping` structure as well as flat `messages` arrays.
 */
export function parseChatGPT(rawText: string): ParsedThread[] {
  let data: unknown;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error('Could not parse ChatGPT JSON file. Please upload a valid conversations.json export.');
  }

  const list: unknown[] = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).conversations)
      ? ((data as Record<string, unknown>).conversations as unknown[])
      : [];

  if (list.length === 0) {
    throw new Error('No conversation array found in this ChatGPT file.');
  }

  const threads: ParsedThread[] = [];

  for (let idx = 0; idx < list.length; idx++) {
    const item = list[idx];
    if (!item || typeof item !== 'object') continue;
    const conv = item as Record<string, unknown>;

    const title =
      typeof conv.title === 'string' && conv.title.trim()
        ? normalizeWhitespace(conv.title)
        : `Untitled Thread ${idx + 1}`;

    const dateInfo = toIsoDate(conv.create_time ?? conv.update_time ?? conv.created_at);
    const userMessages: string[] = [];
    let messageCount = 0;
    let charCount = 0;

    if (conv.mapping && typeof conv.mapping === 'object' && !Array.isArray(conv.mapping)) {
      const nodes = Object.values(conv.mapping as Record<string, unknown>);
      const extractedNodes: Array<{ role: string; text: string; time: number }> = [];

      for (const node of nodes) {
        if (!node || typeof node !== 'object') continue;
        const msg = (node as Record<string, unknown>).message;
        if (!msg || typeof msg !== 'object') continue;
        const msgObj = msg as Record<string, unknown>;
        const author = msgObj.author as Record<string, unknown> | undefined;
        const role = typeof author?.role === 'string' ? author.role.toLowerCase() : '';
        if (role !== 'user' && role !== 'assistant') continue;

        const text = normalizeWhitespace(extractTextFromContent(msgObj.content));
        if (!text) continue;

        const t = typeof msgObj.create_time === 'number' ? msgObj.create_time : 0;
        extractedNodes.push({ role, text, time: t });
      }

      extractedNodes.sort((a, b) => a.time - b.time);
      for (const node of extractedNodes) {
        messageCount++;
        charCount += node.text.length;
        if (node.role === 'user') {
          userMessages.push(node.text);
        }
      }
    } else if (Array.isArray(conv.messages)) {
      for (const msg of conv.messages) {
        if (!msg || typeof msg !== 'object') continue;
        const msgObj = msg as Record<string, unknown>;
        const role = String(msgObj.role ?? msgObj.sender ?? '').toLowerCase();
        const text = normalizeWhitespace(extractTextFromContent(msgObj.content ?? msgObj.text));
        if (!text) continue;
        messageCount++;
        charCount += text.length;
        if (role === 'user' || role === 'human') {
          userMessages.push(text);
        }
      }
    }

    const samplePrompts = collectSamplePrompts(userMessages);
    if (messageCount === 0 && samplePrompts.length === 0) continue;

    threads.push({
      id: typeof conv.id === 'string' ? conv.id : `chatgpt-${idx}`,
      source: 'chatgpt',
      category: 'ai_chats',
      title,
      date: dateInfo.date,
      monthKey: dateInfo.monthKey,
      messageCount,
      userMessageCount: userMessages.length,
      charCount,
      samplePrompts,
    });
  }

  return threads;
}

/**
 * Parse plain-text or Markdown exports into structured entries.
 */
function parseTranscriptMarkdownOrText(
  rawText: string,
  source: ArtifactSourceId,
  category: ArtifactCategory = 'ai_chats',
  fallbackTitlePrefix?: string,
): ParsedThread[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  const sections = trimmed
    .split(/\n(?:---+|\*\*\*+)\n|\n(?=#{1,2}\s+\S)/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);

  const chunks = sections.length > 0 ? sections : [trimmed];
  const threads: ParsedThread[] = [];

  for (let idx = 0; idx < chunks.length; idx++) {
    const chunk = chunks[idx];
    const lines = chunk.split(/\r?\n/);

    let title = fallbackTitlePrefix
      ? `${fallbackTitlePrefix}${chunks.length > 1 ? ` — Section ${idx + 1}` : ''}`
      : `${source.toUpperCase()} Session ${idx + 1}`;
    let dateInfo = { date: '', monthKey: '' };

    const headingMatch = /^#{1,3}\s+(.+)$/.exec(lines[0]?.trim() ?? '');
    if (headingMatch) {
      title = normalizeWhitespace(headingMatch[1]);
    }

    const headerSnippet = lines.slice(0, 6).join(' ');
    const dateMatch = /(\d{4}-\d{2}-\d{2})/.exec(headerSnippet);
    if (dateMatch) {
      dateInfo = toIsoDate(dateMatch[1]);
    }

    const turnRegex = /^(?:\*{0,2})(Human|User|You|Prompt|Me|Assistant|Claude|Gemini|Model)(?:\*{0,2}):\s*(.*)$/i;
    const userMessages: string[] = [];
    let messageCount = 0;
    let currentRole: 'user' | 'assistant' | null = null;
    let buffer: string[] = [];

    const flushTurn = () => {
      const joined = normalizeWhitespace(buffer.join(' '));
      if (!joined) {
        buffer = [];
        return;
      }
      messageCount++;
      if (currentRole === 'user') {
        userMessages.push(joined);
      }
      buffer = [];
    };

    for (const line of lines) {
      const match = turnRegex.exec(line.trim());
      if (match) {
        flushTurn();
        const speaker = match[1].toLowerCase();
        currentRole = ['human', 'user', 'you', 'prompt', 'me'].includes(speaker)
          ? 'user'
          : 'assistant';
        if (match[2]) buffer.push(match[2]);
      } else if (currentRole) {
        buffer.push(line);
      }
    }
    flushTurn();

    if (messageCount === 0) {
      const bodyWithoutHeadings = lines
        .filter((l) => !/^#{1,6}\s+/.test(l.trim()))
        .join('\n')
        .trim();
      const paragraphs = bodyWithoutHeadings
        .split(/\n{2,}/)
        .map(normalizeWhitespace)
        .filter((p) => p.length >= 15);
      for (const p of paragraphs) {
        userMessages.push(p);
      }
      messageCount = Math.max(paragraphs.length, 1);
      if (!headingMatch && paragraphs[0] && !fallbackTitlePrefix) {
        title = truncateExcerpt(paragraphs[0], 64);
      }
    }

    const samplePrompts = collectSamplePrompts(userMessages);
    if (samplePrompts.length === 0) continue;

    threads.push({
      id: `${source}-text-${idx}`,
      source,
      category,
      title,
      date: dateInfo.date,
      monthKey: dateInfo.monthKey,
      messageCount,
      userMessageCount: userMessages.length,
      charCount: chunk.length,
      samplePrompts,
    });
  }

  return threads;
}

/**
 * Parse Claude `.json`, `.md`, or `.txt` export.
 */
export function parseClaude(rawText: string, fileName = 'claude.json'): ParsedThread[] {
  const lowerName = fileName.toLowerCase();
  const trimmed = rawText.trim();

  if (!trimmed) {
    throw new Error('The uploaded Claude file is empty.');
  }

  const looksJson = lowerName.endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{');
  if (looksJson) {
    try {
      const data: unknown = JSON.parse(trimmed);
      const list: unknown[] = Array.isArray(data)
        ? data
        : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).conversations)
          ? ((data as Record<string, unknown>).conversations as unknown[])
          : [];

      const threads: ParsedThread[] = [];
      for (let idx = 0; idx < list.length; idx++) {
        const item = list[idx];
        if (!item || typeof item !== 'object') continue;
        const conv = item as Record<string, unknown>;

        const title =
          typeof conv.name === 'string' && conv.name.trim()
            ? normalizeWhitespace(conv.name)
            : typeof conv.title === 'string' && conv.title.trim()
              ? normalizeWhitespace(conv.title)
              : `Claude Thread ${idx + 1}`;

        const dateInfo = toIsoDate(conv.created_at ?? conv.updated_at ?? conv.date);
        const rawMessages = Array.isArray(conv.chat_messages)
          ? conv.chat_messages
          : Array.isArray(conv.messages)
            ? conv.messages
            : [];

        const userMessages: string[] = [];
        let messageCount = 0;
        let charCount = 0;

        for (const msg of rawMessages) {
          if (!msg || typeof msg !== 'object') continue;
          const msgObj = msg as Record<string, unknown>;
          const sender = String(msgObj.sender ?? msgObj.role ?? '').toLowerCase();
          const text = normalizeWhitespace(
            typeof msgObj.text === 'string' && msgObj.text.trim()
              ? msgObj.text
              : extractTextFromContent(msgObj.content),
          );
          if (!text) continue;
          messageCount++;
          charCount += text.length;
          if (sender === 'human' || sender === 'user') {
            userMessages.push(text);
          }
        }

        const samplePrompts = collectSamplePrompts(userMessages);
        if (messageCount === 0 && samplePrompts.length === 0) continue;

        threads.push({
          id: typeof conv.uuid === 'string' ? conv.uuid : `claude-${idx}`,
          source: 'claude',
          category: 'ai_chats',
          title,
          date: dateInfo.date,
          monthKey: dateInfo.monthKey,
          messageCount,
          userMessageCount: userMessages.length,
          charCount,
          samplePrompts,
        });
      }

      if (threads.length > 0) return threads;
    } catch {
      if (lowerName.endsWith('.json')) {
        throw new Error('Could not parse Claude JSON export. Verify the file is valid JSON.');
      }
    }
  }

  return parseTranscriptMarkdownOrText(trimmed, 'claude', 'ai_chats');
}

/**
 * Parse Google Takeout Gemini `.json`, `.html`, or `.txt` export.
 */
export function parseGemini(rawText: string, fileName = 'MyActivity.json'): ParsedThread[] {
  const lowerName = fileName.toLowerCase();
  const trimmed = rawText.trim();

  if (!trimmed) {
    throw new Error('The uploaded Gemini file is empty.');
  }

  const looksJson = lowerName.endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{');
  if (looksJson) {
    try {
      const data: unknown = JSON.parse(trimmed);
      const list: unknown[] = Array.isArray(data)
        ? data
        : data && typeof data === 'object'
          ? ((data as Record<string, unknown>).conversations as unknown[]) ||
            ((data as Record<string, unknown>).activities as unknown[]) ||
            ((data as Record<string, unknown>).items as unknown[]) ||
            []
          : [];

      if (list.length > 0) {
        const first = list[0] as Record<string, unknown> | undefined;
        const isConversationList = Boolean(first && (Array.isArray(first.messages) || Array.isArray(first.turns)));

        if (isConversationList) {
          const threads: ParsedThread[] = [];
          for (let idx = 0; idx < list.length; idx++) {
            const conv = list[idx] as Record<string, unknown>;
            if (!conv || typeof conv !== 'object') continue;
            const title =
              typeof conv.title === 'string' && conv.title.trim()
                ? normalizeWhitespace(conv.title)
                : `Gemini Session ${idx + 1}`;
            const dateInfo = toIsoDate(conv.created_at ?? conv.time ?? conv.timestamp);
            const msgs = (conv.messages ?? conv.turns ?? []) as unknown[];
            const userMessages: string[] = [];
            let messageCount = 0;
            let charCount = 0;

            for (const msg of msgs) {
              if (!msg || typeof msg !== 'object') continue;
              const msgObj = msg as Record<string, unknown>;
              const role = String(msgObj.role ?? msgObj.author ?? 'user').toLowerCase();
              const text = normalizeWhitespace(extractTextFromContent(msgObj.content ?? msgObj.text ?? msgObj.prompt));
              if (!text) continue;
              messageCount++;
              charCount += text.length;
              if (role === 'user' || role === 'human') userMessages.push(text);
            }

            const samplePrompts = collectSamplePrompts(userMessages);
            if (messageCount === 0 && samplePrompts.length === 0) continue;

            threads.push({
              id: `gemini-conv-${idx}`,
              source: 'gemini',
              category: 'ai_chats',
              title,
              date: dateInfo.date,
              monthKey: dateInfo.monthKey,
              messageCount,
              userMessageCount: userMessages.length,
              charCount,
              samplePrompts,
            });
          }
          return threads;
        }

        interface ActivityEntry {
          prompt: string;
          responseLen: number;
          timestampMs: number;
          date: string;
          monthKey: string;
        }

        const entries: ActivityEntry[] = [];
        for (const item of list) {
          if (!item || typeof item !== 'object') continue;
          const obj = item as Record<string, unknown>;
          let title = typeof obj.title === 'string' ? obj.title : '';
          title = title.replace(/^Prompted\s+/i, '').trim();

          let responseLen = 0;
          if (Array.isArray(obj.safeHtmlItem)) {
            for (const h of obj.safeHtmlItem) {
              if (h && typeof h === 'object' && typeof (h as Record<string, unknown>).html === 'string') {
                responseLen += stripHtmlSafely((h as Record<string, unknown>).html as string).length;
              }
            }
          }

          if (!title && Array.isArray(obj.subtitles)) {
            const sub = obj.subtitles[0] as Record<string, unknown> | undefined;
            if (sub && typeof sub.name === 'string') title = sub.name;
          }

          const cleanedPrompt = normalizeWhitespace(title);
          if (!cleanedPrompt) continue;

          const dateInfo = toIsoDate(obj.time ?? obj.timestamp ?? obj.created_at);
          const timestampMs = typeof obj.time === 'string' ? Date.parse(obj.time) : NaN;
          entries.push({
            prompt: cleanedPrompt,
            responseLen,
            timestampMs: Number.isFinite(timestampMs) ? timestampMs : 0,
            date: dateInfo.date,
            monthKey: dateInfo.monthKey,
          });
        }

        entries.sort((a, b) => a.timestampMs - b.timestampMs);

        const SESSION_GAP_MS = 2 * 60 * 60 * 1000;
        const sessions: ActivityEntry[][] = [];
        for (const entry of entries) {
          const prevSession = sessions[sessions.length - 1];
          const prevEntry = prevSession?.[prevSession.length - 1];
          if (
            prevSession &&
            prevEntry &&
            entry.timestampMs > 0 &&
            prevEntry.timestampMs > 0 &&
            entry.timestampMs - prevEntry.timestampMs <= SESSION_GAP_MS
          ) {
            prevSession.push(entry);
          } else {
            sessions.push([entry]);
          }
        }

        const threads: ParsedThread[] = [];
        for (let idx = 0; idx < sessions.length; idx++) {
          const group = sessions[idx];
          const prompts = group.map((g) => g.prompt);
          const samplePrompts = collectSamplePrompts(prompts);
          if (samplePrompts.length === 0) continue;

          const charCount = group.reduce((acc, g) => acc + g.prompt.length + g.responseLen, 0);
          threads.push({
            id: `gemini-act-${idx}`,
            source: 'gemini',
            category: 'ai_chats',
            title: truncateExcerpt(samplePrompts[0], 68),
            date: group[0].date,
            monthKey: group[0].monthKey,
            messageCount: group.length * 2,
            userMessageCount: group.length,
            charCount,
            samplePrompts,
          });
        }

        return threads;
      }
    } catch {
      if (lowerName.endsWith('.json')) {
        throw new Error('Could not parse Gemini JSON export. Verify the file is valid Takeout JSON.');
      }
    }
  }

  const looksHtml =
    lowerName.endsWith('.html') ||
    lowerName.endsWith('.htm') ||
    /<html|<body|<div\s+class=/i.test(trimmed.slice(0, 600));

  if (looksHtml) {
    const cellRegex = /Prompted\s+([\s\S]{10,1200}?)(?=<br|<\/div>|<\/p>)/gi;
    const rawMatches: Array<{ prompt: string; date: string; monthKey: string }> = [];
    let match: RegExpExecArray | null;

    while ((match = cellRegex.exec(trimmed)) !== null) {
      const prompt = normalizeWhitespace(stripHtmlSafely(match[1]));
      const lookahead = trimmed.slice(match.index, match.index + 800);
      const dateMatch =
        /(\d{4}-\d{2}-\d{2})/.exec(lookahead) ||
        /([A-Z][a-z]{2}\s+\d{1,2},\s+\d{4})/.exec(lookahead);
      const dateInfo = dateMatch ? toIsoDate(dateMatch[1]) : { date: '', monthKey: '' };
      if (!isTrivialPrompt(prompt)) {
        rawMatches.push({ prompt, ...dateInfo });
      }
    }

    if (rawMatches.length > 0) {
      const byDay = new Map<string, Array<{ prompt: string; date: string; monthKey: string }>>();
      for (const item of rawMatches) {
        const key = item.date || 'undated';
        const bucket = byDay.get(key) ?? [];
        bucket.push(item);
        byDay.set(key, bucket);
      }

      const threads: ParsedThread[] = [];
      let idx = 0;
      for (const [, bucket] of byDay) {
        const samplePrompts = collectSamplePrompts(bucket.map((b) => b.prompt));
        if (samplePrompts.length === 0) continue;
        threads.push({
          id: `gemini-html-${idx++}`,
          source: 'gemini',
          category: 'ai_chats',
          title: truncateExcerpt(samplePrompts[0], 68),
          date: bucket[0].date,
          monthKey: bucket[0].monthKey,
          messageCount: bucket.length * 2,
          userMessageCount: bucket.length,
          charCount: bucket.reduce((sum, b) => sum + b.prompt.length * 3, 0),
          samplePrompts,
        });
      }
      return threads;
    }

    return parseTranscriptMarkdownOrText(stripHtmlSafely(trimmed), 'gemini', 'ai_chats');
  }

  return parseTranscriptMarkdownOrText(trimmed, 'gemini', 'ai_chats');
}

export function parseSourceExport(
  source: AISourceId,
  rawText: string,
  fileName: string,
): ParsedThread[] {
  switch (source) {
    case 'chatgpt':
      return parseChatGPT(rawText);
    case 'claude':
      return parseClaude(rawText, fileName);
    case 'gemini':
      return parseGemini(rawText, fileName);
  }
}

const MILESTONE_SIGNAL_REGEX =
  /\b(shipped|ship|launched|launch|merged|merge|deployed|deploy|released|release|milestone|finished|completed|complete|fixed|decided|decision|approved|went live|live in prod|v[0-9]+(?:\.[0-9]+)?|mvp|demo|handoff|submitted|published|breakthrough|resolved|cutover|refactor|signed off|beta|alpha|prototype|benchmark|metrics?|users?)\b/i;

const WHATSAPP_SYSTEM_REGEX =
  /^(messages and calls are end-to-end encrypted|your security code with|you created group|created group|added .+|removed .+|left$|changed the subject|changed this group|changed the group|this message was deleted|you deleted this message|<media omitted>|media omitted|image omitted|video omitted|audio omitted|sticker omitted|document omitted|gif omitted|contact card omitted|null)$/i;

const WHATSAPP_BRACKET_LINE =
  /^\[(\d{1,4}[./-]\d{1,2}[./-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\]\s+([^:\n]{1,80}):\s*(.*)$/;

const WHATSAPP_DASH_LINE =
  /^(\d{1,4}[./-]\d{1,2}[./-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\s*[-–—]\s+([^:\n]{1,80}):\s*(.*)$/;

const SLACK_IGNORED_SUBTYPES = new Set([
  'channel_join',
  'channel_leave',
  'channel_archive',
  'channel_unarchive',
  'channel_name',
  'group_join',
  'group_leave',
  'bot_add',
  'bot_remove',
]);

interface NormalizedChatMessage {
  sender: string;
  text: string;
  date: string;
  monthKey: string;
  bonusWeight?: number;
}

function cleanChatLineUnicode(line: string): string {
  return line
    .replace(/[\ufeff\u200e\u200f\u202a-\u202e]/g, '')
    .replace(/[\u202f\u00a0]/g, ' ');
}

function parseFlexibleChatDate(rawDate: string): { date: string; monthKey: string } {
  const trimmed = rawDate.trim();
  const isoMatch = /^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (year >= 2018 && year <= 2035 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const m = String(month).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      return { date: `${year}-${m}-${d}`, monthKey: `${year}-${m}` };
    }
  }

  const slashMatch = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/.exec(trimmed);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const rawYear = Number(slashMatch[3]);
    const year = rawYear < 100 ? 2000 + rawYear : rawYear;
    if (year < 2018 || year > 2035) return { date: '', monthKey: '' };

    let month: number;
    let day: number;
    if (a > 12 && b <= 12) {
      day = a;
      month = b;
    } else if (b > 12 && a <= 12) {
      month = a;
      day = b;
    } else {
      month = a;
      day = b;
    }

    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const m = String(month).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      return { date: `${year}-${m}-${d}`, monthKey: `${year}-${m}` };
    }
  }

  return toIsoDate(trimmed);
}

function cleanSlackMarkup(raw: string): string {
  return normalizeWhitespace(
    raw
      .replace(/<(https?:\/\/[^|>]+)\|([^>]+)>/g, '$2')
      .replace(/<(https?:\/\/[^>]+)>/g, '$1')
      .replace(/<@[^|>|]+\|([^>]+)>/g, '@$1')
      .replace(/<@([A-Z0-9]+)>/g, '@$1')
      .replace(/<#[^|>|]+\|([^>]+)>/g, '#$1')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>'),
  );
}

function buildGroupChatThreads(
  messages: NormalizedChatMessage[],
  source: 'whatsapp' | 'slack',
  channelTitle: string,
): ParsedThread[] {
  if (messages.length === 0) return [];

  const buckets = new Map<string, NormalizedChatMessage[]>();
  for (const msg of messages) {
    const key = msg.monthKey || 'undated';
    const existing = buckets.get(key) ?? [];
    existing.push(msg);
    buckets.set(key, existing);
  }

  const sortedKeys = Array.from(buckets.keys()).sort((a, b) => {
    if (a === 'undated') return 1;
    if (b === 'undated') return -1;
    return a.localeCompare(b);
  });

  const threads: ParsedThread[] = [];
  const sourceLabel = source === 'whatsapp' ? 'WhatsApp' : 'Slack';

  for (let idx = 0; idx < sortedKeys.length; idx++) {
    const key = sortedKeys[idx];
    const group = buckets.get(key) ?? [];
    if (group.length === 0) continue;

    // Count messages per participant
    const participantCounts = new Map<string, number>();
    let charCount = 0;
    let latestDate = '';

    for (const msg of group) {
      participantCounts.set(msg.sender, (participantCounts.get(msg.sender) ?? 0) + 1);
      charCount += msg.text.length;
      if (msg.date && msg.date > latestDate) {
        latestDate = msg.date;
      }
    }

    const topParticipants = Array.from(participantCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    const participantSummary = topParticipants
      .map(([name, count]) => `${name} (${count} ${count === 1 ? 'msg' : 'msgs'})`)
      .join(', ');

    const headerSummary = truncateExcerpt(
      `${sourceLabel} participants: ${participantSummary} · ${group.length} ${group.length === 1 ? 'message' : 'messages'}`,
      MAX_PROMPT_EXCERPT_CHARS,
    );

    // Score messages to surface key milestones & substantive updates
    const substantive = group.filter((m) => !isTrivialPrompt(m.text));
    const scored = substantive.map((m, i) => {
      const milestoneHits = MILESTONE_SIGNAL_REGEX.test(m.text) ? 140 : 0;
      const lengthScore = Math.min(m.text.length, 220) * 0.6;
      const bonus = m.bonusWeight ?? 0;
      return {
        msg: m,
        order: i,
        score: milestoneHits + lengthScore + bonus,
      };
    });

    scored.sort((a, b) => b.score - a.score || a.order - b.order);

    const samplePrompts: string[] = [headerSummary];
    const seenTexts = new Set<string>();

    for (const item of scored) {
      if (samplePrompts.length >= MAX_SAMPLE_PROMPTS_PER_THREAD) break;
      const normalized = item.msg.text.toLowerCase();
      if (seenTexts.has(normalized)) continue;
      seenTexts.add(normalized);
      const formatted = `${item.msg.sender}: ${item.msg.text}`;
      samplePrompts.push(truncateExcerpt(formatted, MAX_PROMPT_EXCERPT_CHARS));
    }

    // If all messages were very short, still preserve up to 2 direct messages so the thread is never lost
    if (samplePrompts.length === 1) {
      for (const msg of group.slice(0, 2)) {
        samplePrompts.push(truncateExcerpt(`${msg.sender}: ${msg.text}`, MAX_PROMPT_EXCERPT_CHARS));
      }
    }

    const monthTitle = key !== 'undated' ? formatMonthLabel(key) : 'Archive';
    threads.push({
      id: `${source}-${key}-${idx}`,
      source,
      category: 'ai_chats',
      title: `${channelTitle} — ${monthTitle} (${group.length} msgs)`,
      date: latestDate,
      monthKey: key === 'undated' ? '' : key,
      messageCount: group.length,
      userMessageCount: group.length,
      charCount: Math.max(charCount, group.length * 40),
      samplePrompts,
    });
  }

  return threads;
}

function looksLikeWhatsAppExport(rawText: string): boolean {
  const lines = rawText.split(/\r?\n/).slice(0, 40);
  let matches = 0;
  for (const rawLine of lines) {
    const cleaned = cleanChatLineUnicode(rawLine).trim();
    if (!cleaned) continue;
    if (WHATSAPP_BRACKET_LINE.test(cleaned) || WHATSAPP_DASH_LINE.test(cleaned)) {
      matches++;
      if (matches >= 2) return true;
    }
  }
  return matches === 1 && lines.filter((l) => l.trim().length > 0).length <= 3;
}

/**
 * Parse WhatsApp `.txt` chat exports (`[date, time] Sender: message` or `date, time - Sender: message`).
 * Extracts participant names, message counts, monthly activity, and key project milestones.
 */
export function parseWhatsApp(rawText: string, fileName = 'WhatsApp Chat'): ParsedThread[] {
  const lines = rawText.split(/\r?\n/);
  const parsedMessages: NormalizedChatMessage[] = [];
  let current: NormalizedChatMessage | null = null;

  for (const rawLine of lines) {
    const line = cleanChatLineUnicode(rawLine).trim();
    if (!line) continue;

    const match = WHATSAPP_BRACKET_LINE.exec(line) || WHATSAPP_DASH_LINE.exec(line);
    if (match) {
      if (current && current.text && !WHATSAPP_SYSTEM_REGEX.test(current.text)) {
        parsedMessages.push(current);
      }
      const rawDate = match[1];
      const sender = normalizeWhitespace(match[3]);
      const text = normalizeWhitespace(match[4]);
      const { date, monthKey } = parseFlexibleChatDate(rawDate);

      if (!sender || !text || WHATSAPP_SYSTEM_REGEX.test(text)) {
        current = null;
      } else {
        current = { sender, text, date, monthKey };
      }
    } else if (current) {
      // Multi-line message continuation
      const extra = normalizeWhitespace(line);
      if (extra && !WHATSAPP_SYSTEM_REGEX.test(extra)) {
        current.text = `${current.text} ${extra}`.trim();
      }
    }
  }

  if (current && current.text && !WHATSAPP_SYSTEM_REGEX.test(current.text)) {
    parsedMessages.push(current);
  }

  const stem = cleanFileStem(fileName).replace(/^whatsapp chat with\s+/i, '').trim() || 'WhatsApp Thread';
  return buildGroupChatThreads(parsedMessages, 'whatsapp', stem);
}

function isSlackMessageList(list: unknown[]): boolean {
  if (list.length === 0) return false;
  let slackLikeCount = 0;
  const sampleLimit = Math.min(list.length, 8);
  for (let i = 0; i < sampleLimit; i++) {
    const item = list[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const hasSlackTs =
      (typeof obj.ts === 'string' && /^\d{9,11}(?:\.\d+)?$/.test(obj.ts.trim())) ||
      (typeof obj.ts === 'number' && obj.ts > 1_000_000_000);
    const hasSlackText = typeof obj.text === 'string';
    const notAiExport = !obj.mapping && !obj.chat_messages;
    if (notAiExport && hasSlackTs && (hasSlackText || obj.type === 'message')) {
      slackLikeCount++;
    }
  }
  return slackLikeCount >= 1;
}

/**
 * Parse Slack `.json` channel exports (array of message objects with `text` and `ts`, or `{ messages: [...] }`).
 * Extracts participant names, message counts, timestamps, and key milestones.
 */
export function parseSlack(rawText: string, fileName = 'Slack Channel'): ParsedThread[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Could not parse Slack JSON export.');
  }

  const list: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).messages)
      ? ((parsed as Record<string, unknown>).messages as unknown[])
      : [];

  const normalized: NormalizedChatMessage[] = [];

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.type === 'string' && obj.type !== 'message') continue;

    const subtype = typeof obj.subtype === 'string' ? obj.subtype : '';
    const cleanedText = typeof obj.text === 'string' ? cleanSlackMarkup(obj.text) : '';
    if (!cleanedText) continue;
    if (subtype && SLACK_IGNORED_SUBTYPES.has(subtype) && cleanedText.length < 80) continue;

    const userProfile =
      obj.user_profile && typeof obj.user_profile === 'object'
        ? (obj.user_profile as Record<string, unknown>)
        : obj.profile && typeof obj.profile === 'object'
          ? (obj.profile as Record<string, unknown>)
          : null;
    const botProfile =
      obj.bot_profile && typeof obj.bot_profile === 'object'
        ? (obj.bot_profile as Record<string, unknown>)
        : null;

    const sender = normalizeWhitespace(
      String(
        userProfile?.display_name ||
          userProfile?.real_name ||
          userProfile?.name ||
          obj.username ||
          obj.user_name ||
          botProfile?.name ||
          obj.user ||
          'Team Member',
      ),
    );

    const { date, monthKey } = toIsoDate(obj.ts);
    const replyCount = typeof obj.reply_count === 'number' ? obj.reply_count : 0;
    const reactionCount = Array.isArray(obj.reactions) ? obj.reactions.length : 0;

    normalized.push({
      sender: sender || 'Team Member',
      text: cleanedText,
      date,
      monthKey,
      bonusWeight: Math.min(replyCount * 20 + reactionCount * 15, 100),
    });
  }

  const stem = cleanFileStem(fileName) || 'Slack Channel';
  return buildGroupChatThreads(normalized, 'slack', stem);
}

/**
 * Auto-detect and parse ChatGPT, Claude, Gemini, WhatsApp (.txt), or Slack (.json) exports.
 */
export function parseAnyAIChatExport(
  rawText: string,
  fileName: string,
): { source: ChatSourceId; threads: ParsedThread[] } {
  const lower = fileName.toLowerCase();
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error(`"${fileName}" is empty.`);
  }

  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    return { source: 'gemini', threads: parseGemini(rawText, fileName) };
  }

  if (lower.endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object'
          ? ((parsed as Record<string, unknown>).conversations as unknown[]) ||
            ((parsed as Record<string, unknown>).messages as unknown[]) ||
            ((parsed as Record<string, unknown>).activities as unknown[]) ||
            ((parsed as Record<string, unknown>).items as unknown[]) ||
            []
          : [];

      if (isSlackMessageList(list)) {
        return { source: 'slack', threads: parseSlack(rawText, fileName) };
      }

      const sample = (list[0] ?? {}) as Record<string, unknown>;

      if (sample.mapping || (typeof sample.create_time === 'number' && !sample.chat_messages)) {
        return { source: 'chatgpt', threads: parseChatGPT(rawText) };
      }
      if (sample.chat_messages || sample.uuid || lower.includes('claude')) {
        return { source: 'claude', threads: parseClaude(rawText, fileName) };
      }
      if (sample.safeHtmlItem || sample.subtitles || lower.includes('activity') || lower.includes('gemini')) {
        return { source: 'gemini', threads: parseGemini(rawText, fileName) };
      }
      // Fallback order: ChatGPT -> Claude -> Gemini -> Slack
      for (const candidate of ['chatgpt', 'claude', 'gemini'] as AISourceId[]) {
        try {
          const threads = parseSourceExport(candidate, rawText, fileName);
          if (threads.length > 0) return { source: candidate, threads };
        } catch {
          // try next parser
        }
      }
    } catch {
      if (lower.endsWith('.json')) {
        throw new Error(`Could not parse JSON in "${fileName}". Check that it is a valid chat or Slack export.`);
      }
    }
  }

  if (looksLikeWhatsAppExport(trimmed)) {
    const waThreads = parseWhatsApp(trimmed, fileName);
    if (waThreads.length > 0) {
      return { source: 'whatsapp', threads: waThreads };
    }
  }

  const inferredSource: ChatSourceId = lower.includes('gemini')
    ? 'gemini'
    : lower.includes('chatgpt') || lower.includes('openai')
      ? 'chatgpt'
      : 'claude';
  return {
    source: inferredSource,
    threads: parseTranscriptMarkdownOrText(trimmed, inferredSource, 'ai_chats'),
  };
}

function cleanFileStem(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '');
  return normalizeWhitespace(withoutExt.replace(/[_-]+/g, ' ')) || fileName;
}

/**
 * Parse Docs & Notes (`.md`, `.txt`, `.html`, `.pdf`, `.docx`, Notion/Obsidian exports) locally.
 * Plain-text/Markdown/HTML files extract structured sections; binary `.pdf`/`.docx` files
 * extract filename/date/size metadata cleanly without unsafe parsing.
 */
export function parseDocOrNote(
  fileName: string,
  options: {
    rawText?: string;
    fileSizeBytes: number;
    lastModified?: number;
  },
): ParsedThread[] {
  const lower = fileName.toLowerCase();
  const stem = cleanFileStem(fileName);
  const modifiedDate = toIsoDate(options.lastModified ?? Date.now());
  const isTextFormat =
    lower.endsWith('.md') ||
    lower.endsWith('.markdown') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.html') ||
    lower.endsWith('.htm');

  if (isTextFormat && typeof options.rawText === 'string' && options.rawText.trim()) {
    const text =
      lower.endsWith('.html') || lower.endsWith('.htm')
        ? stripHtmlSafely(options.rawText)
        : options.rawText;
    const sections = parseTranscriptMarkdownOrText(text, 'docs', 'docs_notes', stem);
    if (sections.length > 0) {
      return sections.map((sec) => ({
        ...sec,
        date: sec.date || modifiedDate.date,
        monthKey: sec.monthKey || modifiedDate.monthKey,
      }));
    }
  }

  // Metadata summary for binary documents (.pdf, .docx) or very short notes
  const ext = (fileName.split('.').pop() || 'DOC').toUpperCase();
  const sizeKb = Math.max(1, Math.round(options.fileSizeBytes / 1024));
  const summaryLine = `Uploaded ${ext} document "${stem}" (${sizeKb} KB${modifiedDate.date ? `, updated ${modifiedDate.date}` : ''}) as journey documentation & notes.`;

  return [
    {
      id: `doc-meta-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      source: 'docs',
      category: 'docs_notes',
      title: `${stem} (${ext})`,
      date: modifiedDate.date,
      monthKey: modifiedDate.monthKey,
      messageCount: Math.max(3, Math.min(24, Math.round(sizeKb / 12))),
      userMessageCount: Math.max(2, Math.min(12, Math.round(sizeKb / 24))),
      charCount: Math.max(1200, Math.min(24_000, options.fileSizeBytes)),
      samplePrompts: [summaryLine],
    },
  ];
}

/**
 * Extract structured client-side metadata from Design & Media files
 * (screenshots `.png`/`.jpg`/`.webp`, Figma exports `.fig`/notes, video clips `.mp4`/`.mov`).
 */
export function parseMediaArtifact(
  fileName: string,
  options: {
    fileSizeBytes: number;
    lastModified?: number;
    mediaMeta: MediaMetadata;
    rawText?: string;
  },
): ParsedThread[] {
  const stem = cleanFileStem(fileName);
  const modifiedDate = toIsoDate(options.lastModified ?? Date.now());
  const ext = (fileName.split('.').pop() || 'MEDIA').toUpperCase();
  const sizeKb = Math.max(1, Math.round(options.fileSizeBytes / 1024));

  const details: string[] = [];
  if (options.mediaMeta.kind === 'image') {
    details.push('Visual screenshot / design iteration');
    if (options.mediaMeta.width && options.mediaMeta.height) {
      details.push(`${options.mediaMeta.width}×${options.mediaMeta.height}px`);
    }
  } else if (options.mediaMeta.kind === 'video') {
    details.push('Screen recording / product demo clip');
    if (typeof options.mediaMeta.durationSec === 'number' && options.mediaMeta.durationSec > 0) {
      details.push(`${Math.round(options.mediaMeta.durationSec)}s clip`);
    }
  } else {
    details.push('Figma handoff / design artifact');
  }
  details.push(`${sizeKb} KB ${ext}`);
  if (modifiedDate.date) details.push(`captured ${modifiedDate.date}`);

  const samplePrompts = [
    `${details.join(' · ')} — "${stem}".`,
  ];

  if (options.rawText && options.rawText.trim().length >= 15) {
    samplePrompts.push(truncateExcerpt(options.rawText, 240));
  }

  return [
    {
      id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      source: 'media',
      category: 'design_media',
      title: `${stem} (${ext})`,
      date: modifiedDate.date,
      monthKey: modifiedDate.monthKey,
      messageCount: 4,
      userMessageCount: 2,
      charCount: 1800,
      samplePrompts,
    },
  ];
}

function extractKeywords(projectQuery?: string): string[] {
  if (!projectQuery) return [];
  return projectQuery
    .toLowerCase()
    .split(/[\s,;/|]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);
}

function computeKeywordScore(thread: ParsedThread, keywords: string[]): number {
  if (keywords.length === 0) return 0;
  const haystack = `${thread.title} ${thread.samplePrompts.join(' ')}`.toLowerCase();
  let hits = 0;
  for (const kw of keywords) {
    if (haystack.includes(kw)) {
      hits += thread.title.toLowerCase().includes(kw) ? 3 : 1;
    }
  }
  return hits;
}

function computeDepthScore(thread: ParsedThread): number {
  const messageWeight = Math.min(thread.messageCount, 80) * 6;
  const charWeight = Math.min(thread.charCount / 120, 160);
  const promptRichness = thread.samplePrompts.length * 10;
  return Math.round(messageWeight + charWeight + promptRichness);
}

function isDisallowedPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(lower)) {
    return true;
  }
  return false;
}

/**
 * Validate an optional public context URL (LinkedIn, Figma, GitHub, or portfolio link).
 * Strictly allows http/https public hostnames only — never javascript:, data:, or private hosts.
 */
export function validateContextUrl(
  url: string,
): { valid: boolean; normalized?: string; error?: string } {
  const trimmed = url.trim();
  if (!trimmed) return { valid: true, normalized: undefined };

  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, error: 'Context link must use a valid https:// web URL.' };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'Context link must use https://' };
    }
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('.') || isDisallowedPrivateHost(host)) {
      return { valid: false, error: 'Enter a valid public link (LinkedIn, Figma, GitHub, or portfolio).' };
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    const normalized = `https://${host}${cleanPath}`.slice(0, 200);
    return { valid: true, normalized };
  } catch {
    return { valid: false, error: 'Enter a valid URL (e.g. figma.com/file/... or github.com/you).' };
  }
}

export function validateLinkedinUrl(url: string): { valid: boolean; normalized?: string; error?: string } {
  const trimmed = url.trim();
  if (!trimmed) return { valid: true, normalized: undefined };

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'LinkedIn URL must use https://' };
    }
    if (host !== 'linkedin.com' && host !== 'www.linkedin.com') {
      return { valid: false, error: 'Please enter a valid linkedin.com profile URL.' };
    }
    if (!parsed.pathname || parsed.pathname === '/') {
      return { valid: false, error: 'Include your profile path (e.g. linkedin.com/in/yourname).' };
    }
    return { valid: true, normalized: `https://${host}${parsed.pathname.replace(/\/+$/, '')}` };
  } catch {
    return { valid: false, error: 'Please enter a valid LinkedIn profile URL.' };
  }
}

/**
 * Filter noise, rank artifacts & threads by depth & scope relevance, compute accurate metrics,
 * and compress into a fast token-budgeted synthesis payload (~6,000-7,000 tokens max).
 */
export function buildSynthesisPayload(
  files: UploadedSourceFile[],
  options: {
    scope: RecapScope;
    language?: AppLanguage;
    outputFormat?: OutputFormat;
    projectQuery?: string;
    contextUrl?: string;
    linkedinUrl?: string;
    interviewContext?: Partial<InterviewContext>;
    maxChars?: number;
  },
): { payload: SynthesisRequestPayload; metrics: ComputedMetrics } {
  const maxChars = options.maxChars ?? MAX_PAYLOAD_CHARS;
  const allThreads = files.flatMap((f) => f.threads);
  const meaningfulThreads = allThreads.filter((t) => t.samplePrompts.length > 0);
  const useKeywords = options.scope === 'project' || options.scope === 'research';
  const keywords = useKeywords ? extractKeywords(options.projectQuery) : [];

  const scored = meaningfulThreads.map((thread) => {
    const depth = computeDepthScore(thread);
    const keywordScore = computeKeywordScore(thread, keywords);
    return {
      thread,
      depth,
      keywordScore,
      totalRank: depth + keywordScore * 120,
    };
  });

  const matchedItems =
    useKeywords && keywords.length > 0
      ? scored.filter((item) => item.keywordScore > 0)
      : scored;

  const activePool = matchedItems.length > 0 ? matchedItems : scored;
  activePool.sort((a, b) => {
    if (b.totalRank !== a.totalRank) return b.totalRank - a.totalRank;
    return b.thread.date.localeCompare(a.thread.date);
  });

  const monthCounts = new Map<string, number>();
  let totalEstMinutes = 0;

  for (const { thread } of activePool) {
    if (thread.monthKey) {
      monthCounts.set(thread.monthKey, (monthCounts.get(thread.monthKey) ?? 0) + 1);
    }
    const threadMinutes = Math.min(
      Math.max(thread.userMessageCount * 3.5 + thread.charCount / 1800, 6),
      150,
    );
    totalEstMinutes += threadMinutes;
  }

  const monthlyDistribution = Array.from(monthCounts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));

  let peakMonthKey = '';
  let peakCount = 0;
  for (const entry of monthlyDistribution) {
    if (entry.count > peakCount) {
      peakCount = entry.count;
      peakMonthKey = entry.month;
    }
  }

  const activeMonths = Math.max(monthlyDistribution.length, activePool.length > 0 ? 1 : 0);
  const estDeepWorkHours = Math.max(1, Math.round(totalEstMinutes / 60));
  const peakMonth = peakMonthKey ? formatMonthLabel(peakMonthKey) : 'Recent';

  const compactThreads: CompactThreadSummary[] = [];
  let runningChars = 1_400;

  for (const { thread, depth } of activePool) {
    const candidate: CompactThreadSummary = {
      source: thread.source,
      category: thread.category,
      title: truncateExcerpt(thread.title, 90),
      date: thread.date || 'undated',
      messages: thread.messageCount,
      depth_score: depth,
      prompts: thread.samplePrompts.slice(0, MAX_SAMPLE_PROMPTS_PER_THREAD),
    };
    const serializedLen = JSON.stringify(candidate).length + 2;
    if (runningChars + serializedLen > maxChars) {
      if (compactThreads.length >= 12) break;
      const slimCandidate: CompactThreadSummary = {
        ...candidate,
        prompts: candidate.prompts.slice(0, 1).map((p) => truncateExcerpt(p, 140)),
      };
      const slimLen = JSON.stringify(slimCandidate).length + 2;
      if (runningChars + slimLen <= maxChars) {
        compactThreads.push(slimCandidate);
        runningChars += slimLen;
      }
      continue;
    }
    compactThreads.push(candidate);
    runningChars += serializedLen;
  }

  const rawContext = options.contextUrl ?? options.linkedinUrl ?? '';
  const contextValidation = validateContextUrl(rawContext);
  const linkedinValidation = validateLinkedinUrl(options.linkedinUrl ?? '');

  const artifactCategories = Array.from(
    new Set(
      files.map((f) =>
        f.category ?? (f.source === 'docs' ? 'docs_notes' : f.source === 'media' ? 'design_media' : 'ai_chats'),
      ),
    ),
  );

  const cleanInterview = options.interviewContext
    ? {
        role: options.interviewContext.role?.trim().slice(0, 400) || undefined,
        proudestMoment: options.interviewContext.proudestMoment?.trim().slice(0, 400) || undefined,
        highlights: options.interviewContext.highlights?.trim().slice(0, 400) || undefined,
      }
    : undefined;
  const hasInterview = Boolean(
    cleanInterview &&
      (cleanInterview.role || cleanInterview.proudestMoment || cleanInterview.highlights),
  );

  const payload: SynthesisRequestPayload = {
    scope: options.scope,
    language: options.language ?? 'en',
    outputFormat: options.outputFormat ?? 'slides',
    projectQuery: useKeywords ? options.projectQuery?.trim() || undefined : undefined,
    contextUrl: contextValidation.valid ? contextValidation.normalized : undefined,
    linkedinUrl: linkedinValidation.valid ? linkedinValidation.normalized : undefined,
    interviewContext: hasInterview ? cleanInterview : undefined,
    sources: Array.from(new Set(files.map((f) => f.source))),
    artifactCategories,
    metrics: {
      total_threads: activePool.length,
      active_months: activeMonths,
      est_deep_work_hours: estDeepWorkHours,
      peak_month: peakMonth,
    },
    monthly_distribution: monthlyDistribution,
    threads: compactThreads,
  };

  const estimatedTokens = Math.ceil(JSON.stringify(payload).length / 4);

  return {
    payload,
    metrics: {
      total_threads: payload.metrics.total_threads,
      active_months: payload.metrics.active_months,
      est_deep_work_hours: payload.metrics.est_deep_work_hours,
      peak_month: payload.metrics.peak_month,
      matched_threads: matchedItems.length,
      estimated_tokens: estimatedTokens,
    },
  };
}
