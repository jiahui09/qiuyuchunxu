import type { Article, VocabEntry } from '../types/study';

export interface StudyBackupPayload {
  version: 2;
  exportedAt: number;
  activeArticleId: string;
  articles: Article[];
  vocab: VocabEntry[];
}

export type BackupParseResult =
  | { ok: true; data: StudyBackupPayload }
  | { ok: false; error: string };

export function createStudyBackupPayload(
  articles: Article[],
  vocab: VocabEntry[],
  activeArticleId: string
): StudyBackupPayload {
  return {
    version: 2,
    exportedAt: Date.now(),
    activeArticleId,
    articles,
    vocab,
  };
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function parseStudyBackupPayload(rawJson: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: '备份文件不是有效的 JSON 格式。' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: '备份数据结构无效。' };
  }

  if (!Array.isArray(parsed.articles) || !Array.isArray(parsed.vocab)) {
    return { ok: false, error: '备份文件缺少文章或生词数据字段。' };
  }

  const sanitizedArticles: Article[] = [];
  for (const item of parsed.articles) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.title !== 'string' || !Array.isArray(item.sentences)) {
      continue;
    }
    const validSentences = item.sentences
      .filter((s): s is Record<string, unknown> => isRecord(s) && typeof s.id === 'string' && typeof s.english === 'string')
      .map((s) => ({
        id: String(s.id),
        paragraphIndex: typeof s.paragraphIndex === 'number' ? s.paragraphIndex : 0,
        english: String(s.english),
        translation: typeof s.translation === 'string' ? s.translation : '',
        highlights: Array.isArray(s.highlights)
          ? s.highlights.filter(
              (h): h is Article['sentences'][number]['highlights'][number] =>
                isRecord(h) &&
                typeof h.id === 'string' &&
                typeof h.start === 'number' &&
                typeof h.end === 'number' &&
                typeof h.text === 'string'
            )
          : [],
      }));

    if (validSentences.length > 0) {
      sanitizedArticles.push({
        id: item.id,
        title: item.title,
        sourceLabel: typeof item.sourceLabel === 'string' ? item.sourceLabel : '导入备份',
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
        sentences: validSentences,
      });
    }
  }

  if (sanitizedArticles.length === 0) {
    return { ok: false, error: '备份文件中未包含有效的文章记录。' };
  }

  const sanitizedVocab: VocabEntry[] = parsed.vocab
    .filter((v): v is Record<string, unknown> => isRecord(v) && typeof v.id === 'string' && typeof v.word === 'string')
    .map((v) => ({
      id: String(v.id),
      word: String(v.word),
      phonetic: typeof v.phonetic === 'string' ? v.phonetic : undefined,
      meaning: typeof v.meaning === 'string' ? v.meaning : '',
      partOfSpeech: typeof v.partOfSpeech === 'string' ? v.partOfSpeech : undefined,
      note: typeof v.note === 'string' ? v.note : '',
      contextSentence: typeof v.contextSentence === 'string' ? v.contextSentence : undefined,
      articleId: typeof v.articleId === 'string' ? v.articleId : undefined,
      sentenceId: typeof v.sentenceId === 'string' ? v.sentenceId : undefined,
      mastered: Boolean(v.mastered),
      reviewCount: typeof v.reviewCount === 'number' ? v.reviewCount : 0,
      createdAt: typeof v.createdAt === 'number' ? v.createdAt : Date.now(),
      lastReviewedAt: typeof v.lastReviewedAt === 'number' ? v.lastReviewedAt : undefined,
    }));

  const activeArticleId =
    typeof parsed.activeArticleId === 'string' &&
    sanitizedArticles.some((a) => a.id === parsed.activeArticleId)
      ? parsed.activeArticleId
      : sanitizedArticles[0].id;

  return {
    ok: true,
    data: {
      version: 2,
      exportedAt: typeof parsed.exportedAt === 'number' ? parsed.exportedAt : Date.now(),
      activeArticleId,
      articles: sanitizedArticles,
      vocab: sanitizedVocab,
    },
  };
}

export function mergeBackupData(
  currentArticles: Article[],
  currentVocab: VocabEntry[],
  incoming: StudyBackupPayload,
  mode: 'merge' | 'replace'
): { articles: Article[]; vocab: VocabEntry[]; activeArticleId: string } {
  if (mode === 'replace') {
    return {
      articles: incoming.articles,
      vocab: incoming.vocab,
      activeArticleId: incoming.activeArticleId,
    };
  }

  const existingArticleIds = new Set(currentArticles.map((a) => a.id));
  const mergedArticles = [...currentArticles];
  for (const art of incoming.articles) {
    if (!existingArticleIds.has(art.id)) {
      mergedArticles.push(art);
    }
  }

  const existingWords = new Set(currentVocab.map((v) => v.word.toLowerCase()));
  const mergedVocab = [...currentVocab];
  for (const v of incoming.vocab) {
    if (!existingWords.has(v.word.toLowerCase())) {
      mergedVocab.push(v);
    }
  }

  return {
    articles: mergedArticles,
    vocab: mergedVocab,
    activeArticleId: currentArticles[0]?.id || incoming.activeArticleId,
  };
}

export function formatStorageSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
