import type { DictionaryResult, VocabEntry } from '../types/study';
import { getCachedDictEntry, putCachedDictEntry } from '../utils/storage';
import { lookupCoreDictionary } from './coreDictionary';
import {
  cleanWordQuery,
  isSingleWordQuery,
  parseDictionaryApiResponse,
  vocabEntryToDictionaryResult,
} from './dictionaryParser';

const clientCache = new Map<string, DictionaryResult>();
const inFlightRequests = new Map<string, Promise<DictionaryResult>>();

const REQUEST_TIMEOUT_MS = 4500;

export function clearMemoryDictCache(): void {
  clientCache.clear();
}

async function fetchJsonWithTimeout(
  url: string,
  externalSignal?: AbortSignal
): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    return await response.json();
  } catch (err) {
    if (externalSignal?.aborted) {
      throw err;
    }
    return null;
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function lookupWord(
  rawWord: string,
  signal?: AbortSignal,
  localVocab: VocabEntry[] = []
): Promise<DictionaryResult> {
  const cleaned = cleanWordQuery(rawWord);

  if (!cleaned || cleaned.length > 64) {
    throw new Error('请输入有效的英文单词或短语。');
  }

  // 1. Fast in-memory cache
  const memCached = clientCache.get(cleaned);
  if (memCached) {
    return memCached;
  }

  // 2. Persistent IndexedDB offline cache (includes imported ECDICT/JSON packs & prior lookups)
  const idbCached = await getCachedDictEntry(cleaned);
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  if (idbCached) {
    clientCache.set(cleaned, idbCached);
    return idbCached;
  }

  // 3. Built-in starter core offline dictionary (instant zero-network lookup)
  const coreMatch = lookupCoreDictionary(cleaned);
  if (coreMatch) {
    clientCache.set(cleaned, coreMatch);
    return coreMatch;
  }

  const findLocalVocabFallback = (): DictionaryResult | null => {
    const match = localVocab.find((v) => v.word.toLowerCase() === cleaned);
    return match ? vocabEntryToDictionaryResult(match) : null;
  };

  // 4. Offline fast-fail to local saved vocabulary
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const vocabFallback = findLocalVocabFallback();
    if (vocabFallback) {
      return vocabFallback;
    }
    throw new Error('当前处于离线状态且本地词库未收录该词。可导入离线词典（如 ECDICT），或在下方手动记入生词本。');
  }

  // 5. Direct browser CORS lookup (zero backend server dependency)
  let pending = inFlightRequests.get(cleaned);
  if (!pending) {
    pending = (async () => {
      const dictPromise = isSingleWordQuery(cleaned)
        ? fetchJsonWithTimeout(
            `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleaned)}`,
            signal
          )
        : Promise.resolve(null);

      const zhPromise = fetchJsonWithTimeout(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleaned)}&langpair=en|zh-CN`,
        signal
      );

      const [dictJson, zhJson] = await Promise.all([dictPromise, zhPromise]);
      const parsed = parseDictionaryApiResponse(cleaned, dictJson, zhJson);

      if (!parsed) {
        const vocabFallback = findLocalVocabFallback();
        if (vocabFallback) {
          return vocabFallback;
        }
        throw new Error('未在词典中查到该词条（或网络不可达），请检查拼写、导入本地词典或手动记录。');
      }

      clientCache.set(cleaned, parsed);
      void putCachedDictEntry(parsed);
      return parsed;
    })().finally(() => {
      inFlightRequests.delete(cleaned);
    });

    inFlightRequests.set(cleaned, pending);
  }

  return pending;
}

export function playWordAudio(word: string, audioUrl?: string): void {
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (audioUrl && !isOffline) {
    const audio = new Audio(audioUrl);
    audio.play().catch(() => {
      speakWithBrowserTTS(word);
    });
    return;
  }
  speakWithBrowserTTS(word);
}

function speakWithBrowserTTS(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech errors
  }
}
