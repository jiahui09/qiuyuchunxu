import type { Article, DictionaryResult, VocabEntry } from '../types/study';
import { parseArticleText, upsertHighlight } from './textParser';

const STORAGE_KEYS = {
  articles: 'linenote_articles_v1',
  activeArticleId: 'linenote_active_article_v1',
  vocab: 'linenote_vocab_v1',
} as const;

const IDB_NAME = 'linenote_db_v2';
const IDB_VERSION = 2;
const IDB_STORES = {
  articles: 'articles',
  vocab: 'vocab',
  meta: 'meta',
  dictCache: 'dict_cache',
} as const;

export interface PersistResult {
  ok: boolean;
  quotaExceeded?: boolean;
  bytes: number;
}

export function createSeedArticles(): Article[] {
  const passage1 = `In an era of rapid scrolling, reading slowly has become a quiet form of discipline. When we pause to translate a passage line by line, we force our minds to notice every grammatical link and subtle choice of word.

Rather than skimming for a general impression, deliberate translation helps us cultivate sensitivity to nuance. An unfamiliar verb or a nested clause is no longer an obstacle to skip over, but an invitation to look closer.

Over time, this patient habit bridges the gap between passive recognition and active expression. You begin to hear the rhythm of English sentences and articulate your own thoughts with greater clarity.`;

  const sentences1 = parseArticleText(passage1, 'art1');
  if (sentences1[0]) {
    sentences1[0].translation = '在这个快速滑动浏览的时代，慢读已成为一种安静的自律。';
    const phrase1 = 'quiet form of discipline';
    const idx1 = sentences1[0].english.indexOf(phrase1);
    if (idx1 >= 0) {
      sentences1[0].highlights = upsertHighlight([], {
        start: idx1,
        end: idx1 + phrase1.length,
        text: phrase1,
        color: 'sky',
        note: '名词短语作表语：一种安静的自律/修养',
      });
    }
  }
  if (sentences1[2]) {
    const phrase2 = 'cultivate sensitivity';
    const idx2 = sentences1[2].english.indexOf(phrase2);
    if (idx2 >= 0) {
      sentences1[2].highlights = upsertHighlight([], {
        start: idx2,
        end: idx2 + phrase2.length,
        text: phrase2,
        color: 'amber',
        note: '动宾搭配：培养对……的敏感度',
      });
    }
  }

  const passage2 = `Every fluent speaker once stood before a page filled with unfamiliar expressions. The difference lies not in innate talent, but in how consistently a learner unpacks complex sentences.

By marking tricky structures in the margin and revisiting saved words in context, small daily sessions compound into lasting fluency. Even ten focused lines a day can reshape how you read.`;

  const sentences2 = parseArticleText(passage2, 'art2');

  const now = Date.now();
  return [
    {
      id: 'sample-slow-reading',
      title: 'The Quiet Discipline of Slow Reading',
      sourceLabel: '精选精读示例',
      createdAt: now - 3600_000,
      updatedAt: now - 3600_000,
      sentences: sentences1,
    },
    {
      id: 'sample-curiosity-fluency',
      title: 'Why Consistency Shapes Fluency',
      sourceLabel: '精选精读示例',
      createdAt: now - 7200_000,
      updatedAt: now - 7200_000,
      sentences: sentences2,
    },
  ];
}

export function createSeedVocab(): VocabEntry[] {
  const now = Date.now();
  return [
    {
      id: 'vocab-cultivate',
      word: 'cultivate',
      phonetic: '/ˈkʌltɪveɪt/',
      partOfSpeech: 'verb',
      meaning: '培养；陶冶；耕作',
      note: '常见搭配：cultivate a habit / cultivate sensitivity',
      contextSentence:
        'Rather than skimming for a general impression, deliberate translation helps us cultivate sensitivity to nuance.',
      articleId: 'sample-slow-reading',
      sentenceId: 'art1-3',
      mastered: false,
      reviewCount: 0,
      createdAt: now - 3000_000,
    },
    {
      id: 'vocab-nuance',
      word: 'nuance',
      phonetic: '/ˈnjuːɑːns/',
      partOfSpeech: 'noun',
      meaning: '细微差别；微妙之处',
      note: '形容微小的语义或情感差异，阅读理解高频词',
      contextSentence:
        'Rather than skimming for a general impression, deliberate translation helps us cultivate sensitivity to nuance.',
      articleId: 'sample-slow-reading',
      sentenceId: 'art1-3',
      mastered: false,
      reviewCount: 1,
      createdAt: now - 2000_000,
    },
    {
      id: 'vocab-articulate',
      word: 'articulate',
      phonetic: '/ɑːrˈtɪkjəleɪt/',
      partOfSpeech: 'verb / adj',
      meaning: '清晰地表达；善于言辞的',
      note: '作动词时意为“清楚地表达想法”，作形容词意为“口齿伶俐的”',
      contextSentence:
        'You begin to hear the rhythm of English sentences and articulate your own thoughts with greater clarity.',
      articleId: 'sample-slow-reading',
      sentenceId: 'art1-6',
      mastered: true,
      reviewCount: 2,
      createdAt: now - 1000_000,
    },
  ];
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORES.articles)) {
          db.createObjectStore(IDB_STORES.articles, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(IDB_STORES.vocab)) {
          db.createObjectStore(IDB_STORES.vocab, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(IDB_STORES.meta)) {
          db.createObjectStore(IDB_STORES.meta, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(IDB_STORES.dictCache)) {
          db.createObjectStore(IDB_STORES.dictCache, { keyPath: 'word' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeStoreRecords(
  storeName: string,
  records: Array<Record<string, unknown>>
): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.clear();
      for (const rec of records) {
        store.put(rec);
      }
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function readAllFromStore<T>(storeName: string): Promise<T[] | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => {
        db.close();
        resolve(Array.isArray(req.result) ? (req.result as T[]) : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function getCachedDictEntry(word: string): Promise<DictionaryResult | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORES.dictCache, 'readonly');
      const store = tx.objectStore(IDB_STORES.dictCache);
      const req = store.get(word.toLowerCase());
      req.onsuccess = () => {
        db.close();
        const res = req.result as (DictionaryResult & { cachedAt?: number }) | undefined;
        if (!res) {
          resolve(null);
          return;
        }
        resolve({
          word: res.word,
          phonetic: res.phonetic || '',
          audioUrl: res.audioUrl || '',
          zhMeaning: res.zhMeaning || '',
          meanings: Array.isArray(res.meanings) ? res.meanings : [],
          fromOfflineCache: true,
        });
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function putCachedDictEntry(entry: DictionaryResult): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORES.dictCache, 'readwrite');
      const store = tx.objectStore(IDB_STORES.dictCache);
      store.put({
        ...entry,
        word: entry.word.toLowerCase(),
        fromOfflineCache: undefined,
        cachedAt: Date.now(),
      });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function putCachedDictBatch(
  entries: DictionaryResult[],
  onProgress?: (written: number, total: number) => void
): Promise<number> {
  if (entries.length === 0) return 0;
  const db = await openDatabase();
  if (!db) return 0;

  const CHUNK_SIZE = 2000;
  let written = 0;
  const now = Date.now();

  try {
    for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
      const slice = entries.slice(i, i + CHUNK_SIZE);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORES.dictCache, 'readwrite');
        const store = tx.objectStore(IDB_STORES.dictCache);
        for (const entry of slice) {
          store.put({
            word: entry.word.toLowerCase(),
            phonetic: entry.phonetic || '',
            audioUrl: entry.audioUrl || '',
            zhMeaning: entry.zhMeaning || '',
            meanings: Array.isArray(entry.meanings) ? entry.meanings : [],
            cachedAt: now,
          });
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('IndexedDB batch write failed'));
      });
      written += slice.length;
      onProgress?.(written, entries.length);
      await new Promise((r) => window.setTimeout(r, 0));
    }
    return written;
  } finally {
    db.close();
  }
}

export async function getDictCacheCount(): Promise<number> {
  const db = await openDatabase();
  if (!db) return 0;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORES.dictCache, 'readonly');
      const store = tx.objectStore(IDB_STORES.dictCache);
      const req = store.count();
      req.onsuccess = () => {
        db.close();
        resolve(typeof req.result === 'number' ? req.result : 0);
      };
      req.onerror = () => {
        db.close();
        resolve(0);
      };
    } catch {
      db.close();
      resolve(0);
    }
  });
}

export async function clearDictCache(): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORES.dictCache, 'readwrite');
      const store = tx.objectStore(IDB_STORES.dictCache);
      store.clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    const already = await navigator.storage.persisted?.();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function hydrateFromIndexedDB(): Promise<{
  articles: Article[] | null;
  vocab: VocabEntry[] | null;
}> {
  const [articles, vocab] = await Promise.all([
    readAllFromStore<Article>(IDB_STORES.articles),
    readAllFromStore<VocabEntry>(IDB_STORES.vocab),
  ]);
  return {
    articles: articles && articles.length > 0 ? articles.sort((a, b) => b.createdAt - a.createdAt) : null,
    vocab: vocab && vocab.length > 0 ? vocab.sort((a, b) => b.createdAt - a.createdAt) : null,
  };
}

export function loadArticles(): Article[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.articles);
    if (!raw) {
      const seed = createSeedArticles();
      localStorage.setItem(STORAGE_KEYS.articles, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return createSeedArticles();
}

export function saveArticles(articles: Article[]): PersistResult {
  const serialized = JSON.stringify(articles);
  const bytes = new Blob([serialized]).size;

  // Persist to IndexedDB asynchronously (handles large libraries up to hundreds of MB)
  void writeStoreRecords(
    IDB_STORES.articles,
    articles as unknown as Array<Record<string, unknown>>
  );

  // Mirror to localStorage for instant synchronous initial render
  try {
    localStorage.setItem(STORAGE_KEYS.articles, serialized);
    return { ok: true, bytes };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return { ok: false, quotaExceeded: isQuota, bytes };
  }
}

export function loadActiveArticleId(articles: Article[]): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.activeArticleId);
    if (saved && articles.some((a) => a.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return articles[0]?.id || '';
}

export function saveActiveArticleId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.activeArticleId, id);
  } catch {
    // ignore
  }
}

export function loadVocab(): VocabEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.vocab);
    if (!raw) {
      const seed = createSeedVocab();
      localStorage.setItem(STORAGE_KEYS.vocab, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return createSeedVocab();
}

export function saveVocab(entries: VocabEntry[]): PersistResult {
  const serialized = JSON.stringify(entries);
  const bytes = new Blob([serialized]).size;

  void writeStoreRecords(
    IDB_STORES.vocab,
    entries as unknown as Array<Record<string, unknown>>
  );

  try {
    localStorage.setItem(STORAGE_KEYS.vocab, serialized);
    return { ok: true, bytes };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return { ok: false, quotaExceeded: isQuota, bytes };
  }
}

export function exportArticleAsMarkdown(article: Article, vocabList: VocabEntry[]): string {
  const lines: string[] = [];
  lines.push(`# ${article.title}`);
  lines.push('');
  lines.push(`> 导出时间：${new Date().toLocaleString('zh-CN')}`);
  lines.push('');
  lines.push('## 逐句精译与批注');
  lines.push('');

  article.sentences.forEach((s, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    lines.push(`### ${num}. ${s.english}`);
    lines.push(`**译文**：${s.translation.trim() || '（待翻译）'}`);
    if (s.highlights.length > 0) {
      lines.push('**文内批注**：');
      s.highlights.forEach((h) => {
        lines.push(`- \`${h.text}\`：${h.note || '（已划线标记）'}`);
      });
    }
    lines.push('');
  });

  const articleVocab = vocabList.filter((v) => v.articleId === article.id);
  if (articleVocab.length > 0) {
    lines.push('## 本篇生词笔记');
    lines.push('');
    articleVocab.forEach((v) => {
      lines.push(`- **${v.word}** ${v.phonetic ? `(${v.phonetic})` : ''} — ${v.meaning}${v.note ? `｜笔记：${v.note}` : ''}`);
    });
  }

  return lines.join('\n');
}
