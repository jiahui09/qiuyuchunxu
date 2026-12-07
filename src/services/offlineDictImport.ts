import type { DictionaryMeaning, DictionaryResult } from '../types/study';

function splitCsvFields(line: string, delimiter: ',' | '\t'): string[] {
  if (delimiter === '\t') {
    return line.split('\t').map((cell) => cell.trim());
  }

  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function unescapeDictText(raw: string): string {
  return raw.replace(/\\n/g, '\n').replace(/\\r/g, '').trim();
}

function normalizePosLabel(posRaw: string): string {
  const first = posRaw.split('/')[0]?.split(':')[0]?.trim() || '';
  return first;
}

function buildMeaningsFromStrings(
  definitionRaw: string,
  posRaw: string
): DictionaryMeaning[] {
  const cleaned = unescapeDictText(definitionRaw);
  if (!cleaned) return [];
  const defs = cleaned
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4)
    .map((definition) => ({ definition }));

  if (defs.length === 0) return [];
  return [
    {
      partOfSpeech: normalizePosLabel(posRaw),
      definitions: defs,
    },
  ];
}

export function parseDictionaryFileContent(
  content: string,
  fileName = ''
): DictionaryResult[] {
  const trimmed = content.trim();
  if (!trimmed) return [];

  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    return parseJsonDictionary(trimmed);
  }

  return parseDelimitedDictionary(trimmed, lowerName.endsWith('.tsv') ? '\t' : undefined);
}

function parseJsonDictionary(raw: string): DictionaryResult[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('JSON 词典文件格式无效，请检查文件内容。');
  }

  const results: DictionaryResult[] = [];

  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const word = typeof rec.word === 'string' ? rec.word.trim().toLowerCase() : '';
      if (!word || word.length > 64) continue;

      const phonetic = typeof rec.phonetic === 'string' ? rec.phonetic.trim() : '';
      const zhMeaning =
        typeof rec.zhMeaning === 'string'
          ? rec.zhMeaning.trim()
          : typeof rec.translation === 'string'
            ? unescapeDictText(rec.translation)
            : typeof rec.meaning === 'string'
              ? rec.meaning.trim()
              : '';

      let meanings: DictionaryMeaning[] = [];
      if (Array.isArray(rec.meanings)) {
        meanings = rec.meanings
          .filter((m): m is DictionaryMeaning => Boolean(m && typeof m === 'object' && Array.isArray((m as DictionaryMeaning).definitions)))
          .slice(0, 4);
      } else if (typeof rec.definition === 'string') {
        meanings = buildMeaningsFromStrings(
          rec.definition,
          typeof rec.pos === 'string' ? rec.pos : ''
        );
      }

      if (!zhMeaning && meanings.length === 0) continue;
      results.push({
        word,
        phonetic,
        audioUrl: typeof rec.audioUrl === 'string' ? rec.audioUrl : '',
        zhMeaning,
        meanings,
      });
    }
    return results;
  }

  if (parsed && typeof parsed === 'object') {
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      const word = key.trim().toLowerCase();
      if (!word || word.length > 64) continue;

      if (typeof val === 'string') {
        const zh = val.trim();
        if (!zh) continue;
        results.push({
          word,
          phonetic: '',
          audioUrl: '',
          zhMeaning: zh,
          meanings: [],
        });
      } else if (val && typeof val === 'object') {
        const rec = val as Record<string, unknown>;
        const phonetic = typeof rec.phonetic === 'string' ? rec.phonetic.trim() : '';
        const zhMeaning =
          typeof rec.zhMeaning === 'string'
            ? rec.zhMeaning.trim()
            : typeof rec.translation === 'string'
              ? unescapeDictText(rec.translation)
              : typeof rec.meaning === 'string'
                ? rec.meaning.trim()
                : '';
        const meanings = Array.isArray(rec.meanings)
          ? (rec.meanings as DictionaryMeaning[]).slice(0, 4)
          : typeof rec.definition === 'string'
            ? buildMeaningsFromStrings(rec.definition, typeof rec.pos === 'string' ? rec.pos : '')
            : [];
        if (!zhMeaning && meanings.length === 0) continue;
        results.push({
          word,
          phonetic,
          audioUrl: typeof rec.audioUrl === 'string' ? rec.audioUrl : '',
          zhMeaning,
          meanings,
        });
      }
    }
  }

  return results;
}

function parseDelimitedDictionary(
  raw: string,
  forcedDelimiter?: '\t' | ','
): DictionaryResult[] {
  const lines = raw.split(/\r?\n/);
  if (lines.length === 0) return [];

  const firstNonEmpty = lines.find((l) => l.trim().length > 0) || '';
  const delimiter: '\t' | ',' =
    forcedDelimiter ?? (firstNonEmpty.includes('\t') ? '\t' : ',');

  const firstFields = splitCsvFields(firstNonEmpty, delimiter).map((f) =>
    f.toLowerCase().replace(/^\ufeff/, '')
  );

  // Detect header row (ECDICT or generic CSV header)
  const hasHeader =
    firstFields[0] === 'word' ||
    firstFields.includes('translation') ||
    firstFields.includes('meaning');

  let wordIdx = 0;
  let phoneticIdx = -1;
  let defIdx = -1;
  let transIdx = 1;
  let posIdx = -1;

  if (hasHeader) {
    wordIdx = Math.max(0, firstFields.indexOf('word'));
    phoneticIdx = firstFields.indexOf('phonetic');
    defIdx = firstFields.indexOf('definition');
    const tIdx = firstFields.indexOf('translation');
    const mIdx = firstFields.indexOf('meaning');
    const zIdx = firstFields.indexOf('zhmeaning');
    transIdx = tIdx >= 0 ? tIdx : mIdx >= 0 ? mIdx : zIdx >= 0 ? zIdx : 1;
    posIdx = firstFields.indexOf('pos');
  } else if (firstFields.length >= 3 && firstFields[1].startsWith('/')) {
    // Simple 3-column CSV/TSV: word, /phonetic/, meaning
    phoneticIdx = 1;
    transIdx = 2;
  }

  const results: DictionaryResult[] = [];
  let skippedHeader = false;

  for (const line of lines) {
    if (!line.trim()) continue;
    if (hasHeader && !skippedHeader) {
      skippedHeader = true;
      continue;
    }

    const cols = splitCsvFields(line, delimiter);
    const rawWord = (cols[wordIdx] || '').replace(/^\ufeff/, '').trim().toLowerCase();
    if (!rawWord || rawWord.length > 64) continue;

    const rawPhonetic = phoneticIdx >= 0 ? (cols[phoneticIdx] || '').trim() : '';
    const phonetic = rawPhonetic
      ? rawPhonetic.startsWith('/')
        ? rawPhonetic
        : `/${rawPhonetic}/`
      : '';
    const zhMeaning = unescapeDictText(cols[transIdx] || '');
    const pos = posIdx >= 0 ? cols[posIdx] || '' : '';
    const meanings =
      defIdx >= 0 && cols[defIdx] ? buildMeaningsFromStrings(cols[defIdx], pos) : [];

    if (!zhMeaning && meanings.length === 0) continue;

    results.push({
      word: rawWord,
      phonetic,
      audioUrl: '',
      zhMeaning: zhMeaning.replace(/\n+/g, '；'),
      meanings,
    });
  }

  return results;
}
