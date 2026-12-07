import type { HighlightAnnotation, HighlightColor, SentenceItem, VocabEntry } from '../types/study';

const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'etc',
  'eg', 'ie', 'fig', 'no', 'vol', 'pp', 'al', 'inc', 'ltd', 'co',
  'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec',
  'am', 'pm', 'us', 'uk',
]);

function isAbbreviationBeforeDot(text: string, dotIndex: number): boolean {
  // Check single-letter or multi-dot initialisms like U.S. or e.g.
  const before = text.slice(Math.max(0, dotIndex - 12), dotIndex + 1);
  if (/(?:^|[\s(])(?:[A-Za-z]\.){1,3}$/.test(before)) {
    return true;
  }

  // Extract the word immediately preceding the dot
  let i = dotIndex - 1;
  while (i >= 0 && /[A-Za-z]/.test(text[i])) {
    i--;
  }
  const word = text.slice(i + 1, dotIndex).toLowerCase();
  return word.length > 0 && ABBREVIATIONS.has(word);
}

/**
 * Splits a single paragraph string into individual English sentences,
 * preserving abbreviations, decimals, ellipsis, and trailing quotation marks.
 */
export function splitParagraphIntoSentences(paragraph: string): string[] {
  const normalized = paragraph.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') continue;

    // Handle ellipsis "..."
    if (ch === '.' && normalized[i + 1] === '.') {
      continue;
    }

    // Handle decimal numbers like 3.14
    if (ch === '.' && i > 0 && /\d/.test(normalized[i - 1]) && /\d/.test(normalized[i + 1] || '')) {
      continue;
    }

    // Handle common English abbreviations
    if (ch === '.' && isAbbreviationBeforeDot(normalized, i)) {
      // Only treat abbreviation as sentence end if followed by space + clear non-proper start? Usually abbreviations stay mid-sentence.
      continue;
    }

    // Advance over closing quotes/brackets immediately attached to punctuation
    let end = i + 1;
    while (end < normalized.length && /["'”’)\]]/.test(normalized[end])) {
      end++;
    }

    // Sentence boundary requires end of string or whitespace after punctuation/closing quote
    if (end === normalized.length || /\s/.test(normalized[end])) {
      const candidate = normalized.slice(start, end).trim();
      if (candidate) {
        sentences.push(candidate);
      }
      start = end;
      while (start < normalized.length && /\s/.test(normalized[start])) {
        start++;
      }
      i = start - 1;
    }
  }

  const tail = normalized.slice(start).trim();
  if (tail) {
    sentences.push(tail);
  }

  return sentences;
}

/**
 * Splits a full multi-paragraph English text into SentenceItem objects.
 */
export function parseArticleText(rawText: string, idPrefix = 's'): SentenceItem[] {
  const cleaned = rawText.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n+/g, ' ').trim())
    .filter(Boolean);

  const items: SentenceItem[] = [];
  let globalIndex = 0;

  paragraphs.forEach((paragraph, pIdx) => {
    const sentences = splitParagraphIntoSentences(paragraph);
    for (const english of sentences) {
      globalIndex += 1;
      items.push({
        id: `${idPrefix}-${globalIndex}`,
        paragraphIndex: pIdx,
        english,
        translation: '',
        highlights: [],
      });
    }
  });

  return items;
}

export interface ArticleProgress {
  total: number;
  translated: number;
  percentage: number;
  highlightCount: number;
}

export function computeArticleProgress(sentences: SentenceItem[]): ArticleProgress {
  const total = sentences.length;
  if (total === 0) {
    return { total: 0, translated: 0, percentage: 0, highlightCount: 0 };
  }
  let translated = 0;
  let highlightCount = 0;
  for (const s of sentences) {
    if (s.translation.trim().length > 0) {
      translated += 1;
    }
    highlightCount += s.highlights.length;
  }
  return {
    total,
    translated,
    percentage: Math.round((translated / total) * 100),
    highlightCount,
  };
}

export interface TextSegment {
  text: string;
  start: number;
  end: number;
  highlight?: HighlightAnnotation;
}

/**
 * Produces ordered non-overlapping segments from a sentence and its highlights.
 */
export function buildTextSegments(
  text: string,
  highlights: HighlightAnnotation[]
): TextSegment[] {
  if (!text) return [];
  if (!highlights || highlights.length === 0) {
    return [{ text, start: 0, end: text.length }];
  }

  const sorted = [...highlights]
    .filter((h) => h.start >= 0 && h.end <= text.length && h.start < h.end)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const h of sorted) {
    if (h.end <= cursor) {
      // Completely overlapped by an earlier highlight
      continue;
    }
    const effectiveStart = Math.max(h.start, cursor);
    if (effectiveStart > cursor) {
      segments.push({
        text: text.slice(cursor, effectiveStart),
        start: cursor,
        end: effectiveStart,
      });
    }
    segments.push({
      text: text.slice(effectiveStart, h.end),
      start: effectiveStart,
      end: h.end,
      highlight: h,
    });
    cursor = h.end;
  }

  if (cursor < text.length) {
    segments.push({
      text: text.slice(cursor),
      start: cursor,
      end: text.length,
    });
  }

  return segments;
}

/**
 * Inserts a new highlight into a sentence's highlights array, trimming/removing
 * any overlapping previous highlights so ranges remain cleanly disjoint.
 */
export function upsertHighlight(
  highlights: HighlightAnnotation[],
  newHighlight: Omit<HighlightAnnotation, 'id' | 'createdAt'> & { id?: string; createdAt?: number }
): HighlightAnnotation[] {
  const { start, end } = newHighlight;
  if (start < 0 || end <= start) return highlights;

  const nonOverlapping = highlights.filter(
    (h) => h.end <= start || h.start >= end
  );

  const entry: HighlightAnnotation = {
    id: newHighlight.id || `hl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    start,
    end,
    text: newHighlight.text,
    color: newHighlight.color,
    note: newHighlight.note,
    createdAt: newHighlight.createdAt ?? Date.now(),
  };

  return [...nonOverlapping, entry].sort((a, b) => a.start - b.start);
}

export function cleanClickedWord(rawToken: string): string {
  return rawToken.replace(/^[^a-zA-Z'-]+|[^a-zA-Z'-]+$/g, '');
}

export const HIGHLIGHT_LABELS: Record<HighlightColor, string> = {
  amber: '重点词汇',
  sky: '语法结构',
  emerald: '固定搭配',
  rose: '疑难句型',
};

export function filterVocabulary(
  entries: VocabEntry[],
  query: string,
  statusFilter: 'all' | 'learning' | 'mastered'
): VocabEntry[] {
  const q = query.trim().toLowerCase();
  return entries.filter((item) => {
    if (statusFilter === 'learning' && item.mastered) return false;
    if (statusFilter === 'mastered' && !item.mastered) return false;
    if (!q) return true;
    return (
      item.word.toLowerCase().includes(q) ||
      item.meaning.toLowerCase().includes(q) ||
      item.note.toLowerCase().includes(q)
    );
  });
}

export function buildReviewQueue(entries: VocabEntry[]): VocabEntry[] {
  const unmastered = entries.filter((e) => !e.mastered);
  if (unmastered.length > 0) {
    return [...unmastered].sort((a, b) => a.reviewCount - b.reviewCount);
  }
  return [...entries].sort((a, b) => a.reviewCount - b.reviewCount);
}
