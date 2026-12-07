import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Upload } from 'lucide-react';
import type {
  Article,
  CompanionTab,
  DictionaryResult,
  DisplayMode,
  HighlightColor,
  SentenceItem,
  VocabEntry,
} from './types/study';
import {
  exportArticleAsMarkdown,
  hydrateFromIndexedDB,
  loadActiveArticleId,
  loadArticles,
  loadVocab,
  requestPersistentStorage,
  saveActiveArticleId,
  saveArticles,
  saveVocab,
} from './utils/storage';
import {
  createStudyBackupPayload,
  mergeBackupData,
  parseStudyBackupPayload,
  type StudyBackupPayload,
} from './utils/storageCore';
import { computeArticleProgress, parseArticleText, upsertHighlight } from './utils/textParser';
import { lookupWord } from './services/dictionary';
import { HeaderBar } from './components/HeaderBar';
import { SentenceWorkspace } from './components/SentenceWorkspace';
import { StudyCompanion } from './components/StudyCompanion';
import { ImportArticleModal, type ImportModalTab } from './components/ImportArticleModal';
import { OfflineIndicator } from './components/OfflineIndicator';

const SYNC_CHANNEL_NAME = 'linenote_sync_v1';

export default function App() {
  const initialArticles = useMemo(() => loadArticles(), []);
  const [articles, setArticles] = useState<Article[]>(initialArticles);
  const [activeArticleId, setActiveArticleId] = useState<string>(() =>
    loadActiveArticleId(initialArticles)
  );
  const [vocabList, setVocabList] = useState<VocabEntry[]>(() => loadVocab());

  const activeArticle = useMemo(
    () => articles.find((a) => a.id === activeArticleId) || articles[0],
    [articles, activeArticleId]
  );

  const [activeSentenceId, setActiveSentenceId] = useState<string>(
    () => activeArticle?.sentences[0]?.id || ''
  );
  const [flashSentenceId, setFlashSentenceId] = useState<string>('');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('bilingual');
  const [companionTab, setCompanionTab] = useState<CompanionTab>('dictionary');
  const [importOpen, setImportOpen] = useState(false);
  const [importTab, setImportTab] = useState<ImportModalTab>('article');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<number>(() => Date.now());
  const [storageBytes, setStorageBytes] = useState<number>(0);
  const [quotaWarning, setQuotaWarning] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const dragDepthRef = useRef<number>(0);

  // Dictionary state
  const [queryWord, setQueryWord] = useState('');
  const [contextSentence, setContextSentence] = useState<SentenceItem | undefined>(undefined);
  const [dictResult, setDictResult] = useState<DictionaryResult | null>(null);
  const [dictLoading, setDictLoading] = useState(false);
  const [dictError, setDictError] = useState('');

  const articlesRef = useRef(articles);
  articlesRef.current = articles;
  const vocabRef = useRef(vocabList);
  vocabRef.current = vocabList;
  const activeArticleIdRef = useRef(activeArticle?.id || '');
  activeArticleIdRef.current = activeArticle?.id || '';
  const isFirstArticlesMount = useRef(true);
  const isFirstVocabMount = useRef(true);
  const saveTimerRef = useRef<number | null>(null);
  const lookupAbortRef = useRef<AbortController | null>(null);
  const syncChannelRef = useRef<BroadcastChannel | null>(null);
  const isHydratingRef = useRef(false);

  // Hydrate from IndexedDB on mount and request persistent storage
  useEffect(() => {
    let cancelled = false;
    void requestPersistentStorage();
    hydrateFromIndexedDB().then((idbData) => {
      if (cancelled) return;
      isHydratingRef.current = true;
      if (idbData.articles && idbData.articles.length > 0) {
        const localSerialized = JSON.stringify(articlesRef.current);
        const idbSerialized = JSON.stringify(idbData.articles);
        if (idbSerialized !== localSerialized && idbData.articles.length >= articlesRef.current.length) {
          setArticles(idbData.articles);
        }
      }
      if (idbData.vocab && idbData.vocab.length > 0) {
        const localVocabSerialized = JSON.stringify(vocabRef.current);
        const idbVocabSerialized = JSON.stringify(idbData.vocab);
        if (idbVocabSerialized !== localVocabSerialized && idbData.vocab.length >= vocabRef.current.length) {
          setVocabList(idbData.vocab);
        }
      }
      requestAnimationFrame(() => {
        isHydratingRef.current = false;
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Cross-tab BroadcastChannel synchronization
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    syncChannelRef.current = channel;
    channel.onmessage = (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      isHydratingRef.current = true;
      if (msg.type === 'articles' && Array.isArray(msg.payload)) {
        setArticles(msg.payload);
      } else if (msg.type === 'vocab' && Array.isArray(msg.payload)) {
        setVocabList(msg.payload);
      }
      requestAnimationFrame(() => {
        isHydratingRef.current = false;
      });
    };
    return () => {
      channel.close();
      syncChannelRef.current = null;
    };
  }, []);

  const flushArticlesNow = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const res = saveArticles(articlesRef.current);
    setStorageBytes(res.bytes);
    setQuotaWarning(Boolean(res.quotaExceeded));
    setSaveState('saved');
    setLastSavedAt(Date.now());
  }, []);

  // Debounced persistence for articles (0ms input lag while typing, 350ms idle write)
  useEffect(() => {
    if (isFirstArticlesMount.current) {
      isFirstArticlesMount.current = false;
      const bytes = new Blob([JSON.stringify(articles)]).size;
      setStorageBytes(bytes);
      return;
    }
    if (isHydratingRef.current) return;

    setSaveState('saving');
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      const res = saveArticles(articlesRef.current);
      setStorageBytes(res.bytes);
      setQuotaWarning(Boolean(res.quotaExceeded));
      setSaveState('saved');
      setLastSavedAt(Date.now());
      syncChannelRef.current?.postMessage({
        type: 'articles',
        payload: articlesRef.current,
      });
      saveTimerRef.current = null;
    }, 350);
  }, [articles]);

  // Flush pending saves synchronously when page hides, unloads, or blurs
  useEffect(() => {
    const handleFlush = () => {
      if (saveTimerRef.current !== null) {
        flushArticlesNow();
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleFlush();
      }
    };
    window.addEventListener('beforeunload', handleFlush);
    window.addEventListener('pagehide', handleFlush);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      handleFlush();
      window.removeEventListener('beforeunload', handleFlush);
      window.removeEventListener('pagehide', handleFlush);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [flushArticlesNow]);

  useEffect(() => {
    if (activeArticleId) {
      saveActiveArticleId(activeArticleId);
    }
  }, [activeArticleId]);

  useEffect(() => {
    if (isFirstVocabMount.current) {
      isFirstVocabMount.current = false;
      return;
    }
    if (isHydratingRef.current) return;
    const res = saveVocab(vocabList);
    if (res.quotaExceeded) {
      setQuotaWarning(true);
    }
    syncChannelRef.current?.postMessage({
      type: 'vocab',
      payload: vocabList,
    });
  }, [vocabList]);

  useEffect(() => {
    if (activeArticle && !activeArticle.sentences.some((s) => s.id === activeSentenceId)) {
      setActiveSentenceId(activeArticle.sentences[0]?.id || '');
    }
  }, [activeArticle, activeSentenceId]);

  const handleLookupWord = useCallback(async (rawWord: string, sentence?: SentenceItem) => {
    const trimmed = rawWord.trim();
    if (!trimmed) return;

    lookupAbortRef.current?.abort();
    const controller = new AbortController();
    lookupAbortRef.current = controller;

    setCompanionTab('dictionary');
    setQueryWord(trimmed);
    if (sentence) {
      setContextSentence(sentence);
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && sentence) {
      requestAnimationFrame(() => {
        document.getElementById('study-companion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    setDictLoading(true);
    setDictError('');
    try {
      const res = await lookupWord(trimmed, controller.signal, vocabRef.current);
      if (!controller.signal.aborted) {
        setDictResult(res);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!controller.signal.aborted) {
        setDictResult(null);
        setDictError(err instanceof Error ? err.message : '查词失败，请稍后重试。');
      }
    } finally {
      if (!controller.signal.aborted) {
        setDictLoading(false);
      }
    }
  }, []);

  const handleTranslationChange = useCallback((sentenceId: string, value: string) => {
    const targetArticleId = activeArticleIdRef.current;
    setArticles((prev) =>
      prev.map((art) => {
        if (art.id !== targetArticleId) return art;
        return {
          ...art,
          updatedAt: Date.now(),
          sentences: art.sentences.map((s) =>
            s.id === sentenceId ? { ...s, translation: value } : s
          ),
        };
      })
    );
  }, []);

  const handleAddHighlight = useCallback(
    (
      sentenceId: string,
      start: number,
      end: number,
      text: string,
      color: HighlightColor,
      note: string
    ) => {
      const targetArticleId = activeArticleIdRef.current;
      setArticles((prev) =>
        prev.map((art) => {
          if (art.id !== targetArticleId) return art;
          return {
            ...art,
            updatedAt: Date.now(),
            sentences: art.sentences.map((s) => {
              if (s.id !== sentenceId) return s;
              return {
                ...s,
                highlights: upsertHighlight(s.highlights, {
                  start,
                  end,
                  text,
                  color,
                  note,
                }),
              };
            }),
          };
        })
      );
    },
    []
  );

  const handleUpdateHighlight = useCallback(
    (sentenceId: string, highlightId: string, note: string, color: HighlightColor) => {
      const targetArticleId = activeArticleIdRef.current;
      setArticles((prev) =>
        prev.map((art) => {
          if (art.id !== targetArticleId) return art;
          return {
            ...art,
            updatedAt: Date.now(),
            sentences: art.sentences.map((s) => {
              if (s.id !== sentenceId) return s;
              return {
                ...s,
                highlights: s.highlights.map((h) =>
                  h.id === highlightId ? { ...h, note, color } : h
                ),
              };
            }),
          };
        })
      );
    },
    []
  );

  const handleDeleteHighlight = useCallback((sentenceId: string, highlightId: string) => {
    const targetArticleId = activeArticleIdRef.current;
    setArticles((prev) =>
      prev.map((art) => {
        if (art.id !== targetArticleId) return art;
        return {
          ...art,
          updatedAt: Date.now(),
          sentences: art.sentences.map((s) => {
            if (s.id !== sentenceId) return s;
            return {
              ...s,
              highlights: s.highlights.filter((h) => h.id !== highlightId),
            };
          }),
        };
      })
    );
  }, []);

  const handleImportArticle = useCallback((title: string, rawText: string) => {
    const id = `art-${Date.now()}`;
    const sentences = parseArticleText(rawText, id);
    const newArticle: Article = {
      id,
      title,
      sourceLabel: '自定义导入',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      sentences,
    };
    setArticles((prev) => [newArticle, ...prev]);
    setActiveArticleId(id);
    setActiveSentenceId(sentences[0]?.id || '');
    setDisplayMode('bilingual');
  }, []);

  const handleRestoreBackup = useCallback(
    (payload: StudyBackupPayload, mode: 'merge' | 'replace') => {
      const result = mergeBackupData(articlesRef.current, vocabRef.current, payload, mode);
      setArticles(result.articles);
      setVocabList(result.vocab);
      setActiveArticleId(result.activeArticleId);
    },
    []
  );

  const handleDeleteArticle = useCallback(
    (id: string) => {
      setArticles((prev) => {
        if (prev.length <= 1) return prev;
        const remaining = prev.filter((a) => a.id !== id);
        if (id === activeArticleIdRef.current && remaining[0]) {
          setActiveArticleId(remaining[0].id);
        }
        return remaining;
      });
    },
    []
  );

  const handleAddVocab = useCallback(
    (payload: {
      word: string;
      phonetic?: string;
      partOfSpeech?: string;
      meaning: string;
      note: string;
      contextSentence?: string;
      sentenceId?: string;
    }) => {
      const normalizedWord = payload.word.trim();
      if (!normalizedWord) return;
      const currentArticleId = activeArticleIdRef.current;
      setVocabList((prev) => {
        const existingIndex = prev.findIndex(
          (v) => v.word.toLowerCase() === normalizedWord.toLowerCase()
        );
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            phonetic: payload.phonetic || updated[existingIndex].phonetic,
            partOfSpeech: payload.partOfSpeech || updated[existingIndex].partOfSpeech,
            meaning: payload.meaning || updated[existingIndex].meaning,
            note: payload.note || updated[existingIndex].note,
            contextSentence: payload.contextSentence || updated[existingIndex].contextSentence,
            articleId: currentArticleId || updated[existingIndex].articleId,
            sentenceId: payload.sentenceId || updated[existingIndex].sentenceId,
          };
          return updated;
        }
        const newEntry: VocabEntry = {
          id: `vocab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          word: normalizedWord,
          phonetic: payload.phonetic,
          partOfSpeech: payload.partOfSpeech,
          meaning: payload.meaning,
          note: payload.note,
          contextSentence: payload.contextSentence,
          articleId: currentArticleId,
          sentenceId: payload.sentenceId,
          mastered: false,
          reviewCount: 0,
          createdAt: Date.now(),
        };
        return [newEntry, ...prev];
      });
    },
    []
  );

  const handleToggleMastered = useCallback((id: string) => {
    setVocabList((prev) =>
      prev.map((v) => (v.id === id ? { ...v, mastered: !v.mastered } : v))
    );
  }, []);

  const handleRecordReview = useCallback((id: string, mastered: boolean) => {
    setVocabList((prev) =>
      prev.map((v) =>
        v.id === id
          ? {
              ...v,
              mastered,
              reviewCount: v.reviewCount + 1,
              lastReviewedAt: Date.now(),
            }
          : v
      )
    );
  }, []);

  const handleDeleteVocab = useCallback((id: string) => {
    setVocabList((prev) => prev.filter((v) => v.id !== id));
  }, []);

  const handleJumpToSentence = useCallback((articleId?: string, sentenceId?: string) => {
    if (articleId && articleId !== activeArticleIdRef.current) {
      const targetExists = articlesRef.current.some((a) => a.id === articleId);
      if (targetExists) {
        setActiveArticleId(articleId);
      }
    }
    if (sentenceId) {
      setActiveSentenceId(sentenceId);
      setFlashSentenceId(sentenceId);
      window.setTimeout(() => {
        setFlashSentenceId((curr) => (curr === sentenceId ? '' : curr));
      }, 1500);
      requestAnimationFrame(() => {
        const el = document.getElementById(`sentence-row-${sentenceId}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  }, []);

  const handleExportMarkdown = useCallback(() => {
    if (!activeArticle) return;
    const md = exportArticleAsMarkdown(activeArticle, vocabList);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeArticle.title.replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]+/g, '_')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [activeArticle, vocabList]);

  const handleExportBackup = useCallback(() => {
    const payload = createStudyBackupPayload(
      articlesRef.current,
      vocabRef.current,
      activeArticleIdRef.current
    );
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `linenote-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const handleOpenImport = useCallback((tab: ImportModalTab = 'article') => {
    setImportTab(tab);
    setImportOpen(true);
  }, []);

  const progress = useMemo(
    () => computeArticleProgress(activeArticle?.sentences || []),
    [activeArticle?.sentences]
  );

  const savedTimeText = useMemo(() => {
    if (saveState === 'saving') return '正在保存...';
    const d = new Date(lastSavedAt);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `已实时保存 ${hh}:${mm}`;
  }, [lastSavedAt, saveState]);

  const handleDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFile(true);
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFile(false);
    }
  }, []);

  const handleDropFile = useCallback(
    async (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDraggingFile(false);
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;

      const lower = file.name.toLowerCase();
      if (lower.endsWith('.json')) {
        try {
          const text = await file.text();
          const parsed = parseStudyBackupPayload(text);
          if (parsed.ok) {
            handleRestoreBackup(parsed.data, 'merge');
          } else {
            handleOpenImport('backup');
          }
        } catch {
          handleOpenImport('backup');
        }
        return;
      }

      if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.text') || file.type.startsWith('text/')) {
        try {
          const text = await file.text();
          const cleanedTitle = file.name.replace(/\.(txt|md|text)$/i, '').trim() || '导入文章';
          if (text.trim()) {
            handleImportArticle(cleanedTitle, text);
          }
        } catch {
          handleOpenImport('article');
        }
      }
    },
    [handleImportArticle, handleOpenImport, handleRestoreBackup]
  );

  if (!activeArticle) return null;

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDropFile}
      className="min-h-screen bg-slate-50 text-slate-900 flex flex-col relative"
    >
      <HeaderBar
        articleTitle={activeArticle.title}
        progress={progress}
        vocabCount={vocabList.length}
        lastSavedText={savedTimeText}
        quotaWarning={quotaWarning}
        onOpenImport={() => handleOpenImport('article')}
        onExportMarkdown={handleExportMarkdown}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Zone (~65%): Line-by-Line Reading & Translation Sheet */}
          <div className="lg:col-span-7 xl:col-span-8 min-w-0">
            <SentenceWorkspace
              articles={articles}
              activeArticle={activeArticle}
              activeSentenceId={activeSentenceId}
              flashSentenceId={flashSentenceId}
              displayMode={displayMode}
              activeWord={queryWord}
              storageBytes={storageBytes}
              onSelectArticle={setActiveArticleId}
              onDeleteArticle={handleDeleteArticle}
              onChangeDisplayMode={setDisplayMode}
              onFocusSentence={setActiveSentenceId}
              onTranslationChange={handleTranslationChange}
              onWordClick={handleLookupWord}
              onAddHighlight={handleAddHighlight}
              onUpdateHighlight={handleUpdateHighlight}
              onDeleteHighlight={handleDeleteHighlight}
              onOpenImport={handleOpenImport}
              onExportBackup={handleExportBackup}
            />
          </div>

          {/* Right Zone (~35%): Dictionary, Vocabulary Review & Annotations */}
          <div id="study-companion" className="lg:col-span-5 xl:col-span-4 min-w-0 scroll-mt-16">
            <StudyCompanion
              activeTab={companionTab}
              onChangeTab={setCompanionTab}
              queryWord={queryWord}
              contextSentence={contextSentence}
              dictResult={dictResult}
              dictLoading={dictLoading}
              dictError={dictError}
              vocabList={vocabList}
              sentences={activeArticle.sentences}
              onSearchWord={(word) => handleLookupWord(word)}
              onAddVocab={handleAddVocab}
              onToggleMastered={handleToggleMastered}
              onRecordReview={handleRecordReview}
              onDeleteVocab={handleDeleteVocab}
              onAddManualVocab={(payload) => handleAddVocab(payload)}
              onJumpToSentence={handleJumpToSentence}
              onUpdateHighlight={handleUpdateHighlight}
              onDeleteHighlight={handleDeleteHighlight}
              onOpenDictManager={() => handleOpenImport('dictionary')}
            />
          </div>
        </div>
      </main>

      <ImportArticleModal
        isOpen={importOpen}
        initialTab={importTab}
        onClose={() => setImportOpen(false)}
        onImport={handleImportArticle}
        onRestoreBackup={handleRestoreBackup}
      />

      <OfflineIndicator />

      {isDraggingFile && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-50 bg-blue-950/30 backdrop-blur-[2px] flex items-center justify-center p-6 pointer-events-none"
        >
          <div className="max-w-md w-full bg-white border-2 border-dashed border-blue-600 rounded-2xl p-8 text-center shadow-2xl space-y-2.5">
            <Upload className="w-8 h-8 text-blue-700 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">
              松开即可直接导入学习资料
            </p>
            <p className="text-xs text-slate-500">
              支持 .txt / .md 英文文章自动逐句拆分，或 .json 学习备份合并恢复
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
