import type { DictionaryMeaning, DictionaryResult, VocabEntry } from '../types/study';

export function cleanWordQuery(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^[^a-zA-Z'-]+|[^a-zA-Z'-]+$/g, '');
}

export function isSingleWordQuery(cleaned: string): boolean {
  return /^[a-zA-Z'-]+$/.test(cleaned);
}

interface RawPhonetic {
  text?: unknown;
  audio?: unknown;
}

interface RawDefinition {
  definition?: unknown;
  example?: unknown;
}

interface RawMeaning {
  partOfSpeech?: unknown;
  definitions?: unknown;
}

interface RawDictEntry {
  phonetic?: unknown;
  phonetics?: unknown;
  meanings?: unknown;
}

export function parseDictionaryApiResponse(
  cleaned: string,
  dictJson: unknown,
  zhJson: unknown
): DictionaryResult | null {
  let phonetic = '';
  let audioUrl = '';
  const meanings: DictionaryMeaning[] = [];

  if (Array.isArray(dictJson) && dictJson.length > 0) {
    const entry = dictJson[0] as RawDictEntry;
    if (typeof entry?.phonetic === 'string' && entry.phonetic.trim()) {
      phonetic = entry.phonetic.trim();
    }
    if (Array.isArray(entry?.phonetics)) {
      for (const item of entry.phonetics as RawPhonetic[]) {
        if (!phonetic && typeof item?.text === 'string' && item.text.trim()) {
          phonetic = item.text.trim();
        }
        if (!audioUrl && typeof item?.audio === 'string' && item.audio.startsWith('http')) {
          audioUrl = item.audio;
        }
      }
    }
    if (Array.isArray(entry?.meanings)) {
      for (const m of (entry.meanings as RawMeaning[]).slice(0, 4)) {
        const defs = Array.isArray(m?.definitions)
          ? (m.definitions as RawDefinition[])
              .slice(0, 3)
              .filter((d) => typeof d?.definition === 'string' && d.definition.trim().length > 0)
              .map((d) => ({
                definition: String(d.definition).trim(),
                example: typeof d.example === 'string' && d.example.trim() ? d.example.trim() : undefined,
              }))
          : [];
        if (defs.length > 0) {
          meanings.push({
            partOfSpeech: typeof m?.partOfSpeech === 'string' ? m.partOfSpeech : '',
            definitions: defs,
          });
        }
      }
    }
  }

  let zhMeaning = '';
  if (
    zhJson &&
    typeof zhJson === 'object' &&
    'responseData' in zhJson &&
    zhJson.responseData &&
    typeof (zhJson as { responseData?: { translatedText?: unknown } }).responseData?.translatedText === 'string'
  ) {
    const candidate = String(
      (zhJson as { responseData: { translatedText: string } }).responseData.translatedText
    ).trim();
    if (candidate && candidate.toLowerCase() !== cleaned.toLowerCase()) {
      zhMeaning = candidate;
    }
  }

  if (meanings.length === 0 && !zhMeaning) {
    return null;
  }

  return {
    word: cleaned,
    phonetic,
    audioUrl,
    zhMeaning,
    meanings,
  };
}

export function vocabEntryToDictionaryResult(entry: VocabEntry): DictionaryResult {
  return {
    word: entry.word,
    phonetic: entry.phonetic || '',
    audioUrl: '',
    zhMeaning: entry.meaning,
    meanings: entry.note
      ? [
          {
            partOfSpeech: entry.partOfSpeech || '本地生词笔记',
            definitions: [
              {
                definition: entry.note,
                example: entry.contextSentence,
              },
            ],
          },
        ]
      : [],
    fromOfflineCache: true,
  };
}
