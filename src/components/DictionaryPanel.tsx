import { useState, useEffect, type FormEvent } from 'react';
import { BookmarkPlus, Check, Search, Volume2 } from 'lucide-react';
import type { DictionaryResult, SentenceItem } from '../types/study';
import { playWordAudio } from '../services/dictionary';

interface DictionaryPanelProps {
  queryWord: string;
  contextSentence?: SentenceItem;
  result: DictionaryResult | null;
  loading: boolean;
  error: string;
  isAlreadySaved: boolean;
  onSearchWord: (word: string) => void;
  onAddVocab: (payload: {
    word: string;
    phonetic?: string;
    partOfSpeech?: string;
    meaning: string;
    note: string;
    contextSentence?: string;
    sentenceId?: string;
  }) => void;
  onOpenDictManager?: () => void;
}

export function DictionaryPanel({
  queryWord,
  contextSentence,
  result,
  loading,
  error,
  isAlreadySaved,
  onSearchWord,
  onAddVocab,
  onOpenDictManager,
}: DictionaryPanelProps) {
  const [inputValue, setInputValue] = useState(queryWord);
  const [customMeaning, setCustomMeaning] = useState('');
  const [vocabNote, setVocabNote] = useState('');
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    setInputValue(queryWord);
    setJustAdded(false);
    setVocabNote('');
  }, [queryWord]);

  useEffect(() => {
    if (result) {
      setCustomMeaning(result.zhMeaning || result.meanings[0]?.definitions[0]?.definition || '');
    } else {
      setCustomMeaning('');
    }
  }, [result]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    onSearchWord(inputValue.trim());
  };

  const handleSaveToVocab = (e: FormEvent) => {
    e.preventDefault();
    const targetWord = (result?.word || inputValue).trim();
    if (!targetWord) return;
    onAddVocab({
      word: targetWord,
      phonetic: result?.phonetic,
      partOfSpeech: result?.meanings[0]?.partOfSpeech,
      meaning: customMeaning.trim() || '（待补充释义）',
      note: vocabNote.trim(),
      contextSentence: contextSentence?.english,
      sentenceId: contextSentence?.id,
    });
    setJustAdded(true);
    setVocabNote('');
  };

  return (
    <div className="p-5 space-y-4">
      {/* Dictionary Search Input */}
      <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="输入英文单词或短语查词"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="输入英文单词查词，或点击左侧文中单词..."
            className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          查询
        </button>
      </form>

      {/* Initial Empty Prompt */}
      {!queryWord && !loading && !result && !error && (
        <div className="py-10 text-center space-y-2.5">
          <p className="text-sm font-medium text-slate-700">点击左侧文章中的任意英文单词</p>
          <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
            即可在此查看音标、真人发音、中英释义与例句，并一键连同原句语境加入生词本。
          </p>
          {onOpenDictManager && (
            <button
              type="button"
              onClick={onOpenDictManager}
              className="text-xs font-medium text-blue-700 hover:underline underline-offset-4 cursor-pointer"
            >
              管理或导入本地离线词库 (.csv / .json)
            </button>
          )}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-3 py-4" aria-busy="true" aria-label="正在查询词典">
          <div className="h-6 w-36 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-24 bg-slate-100 rounded animate-pulse" />
          <div className="h-16 w-full bg-slate-100 rounded-lg animate-pulse" />
          <div className="h-20 w-full bg-slate-100 rounded-lg animate-pulse" />
        </div>
      )}

      {/* Error / Manual Entry Fallback */}
      {!loading && error && (
        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
          <p className="text-xs text-rose-600 font-medium">{error}</p>
          {inputValue.trim() && (
            <form onSubmit={handleSaveToVocab} className="space-y-2.5 pt-2 border-t border-slate-200">
              <div className="text-xs font-medium text-slate-700">
                仍可手动将 “{inputValue.trim()}” 记入生词本：
              </div>
              <input
                type="text"
                value={customMeaning}
                onChange={(e) => setCustomMeaning(e.target.value)}
                placeholder="输入中文释义..."
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="text"
                value={vocabNote}
                onChange={(e) => setVocabNote(e.target.value)}
                placeholder="添加记忆笔记或搭配（可选）..."
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                className="w-full py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                加入生词本
              </button>
            </form>
          )}
        </div>
      )}

      {/* Populated Dictionary Entry */}
      {!loading && !error && result && (
        <div className="space-y-4">
          {/* Headword & Pronunciation */}
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h3 className="font-serif-en text-2xl font-semibold text-slate-900 leading-tight">
                {result.word}
              </h3>
              <div className="mt-1 flex items-center flex-wrap gap-2 text-xs text-slate-500">
                {result.phonetic && (
                  <span className="font-mono text-slate-600">{result.phonetic}</span>
                )}
                {result.meanings[0]?.partOfSpeech && (
                  <>
                    {result.phonetic && <span aria-hidden="true">·</span>}
                    <span>{result.meanings[0].partOfSpeech}</span>
                  </>
                )}
                {result.fromOfflineCache && (
                  <>
                    {(result.phonetic || result.meanings[0]?.partOfSpeech) && (
                      <span aria-hidden="true">·</span>
                    )}
                    <span className="text-slate-400">本地离线缓存</span>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => playWordAudio(result.word, result.audioUrl)}
              aria-label={`朗读单词 ${result.word}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              <span>发音</span>
            </button>
          </div>

          {/* Chinese Gloss */}
          {result.zhMeaning && (
            <div className="px-3.5 py-2.5 rounded-lg bg-blue-50/70 border border-blue-100">
              <div className="text-[11px] font-medium text-blue-700 mb-0.5">参考释义</div>
              <div className="text-sm font-semibold text-slate-900">{result.zhMeaning}</div>
            </div>
          )}

          {/* English Definitions & Examples */}
          {result.meanings.length > 0 && (
            <div className="space-y-3 max-h-[250px] overflow-y-auto pr-1">
              {result.meanings.map((meaning, idx) => (
                <div key={`${meaning.partOfSpeech}-${idx}`} className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700 italic">
                    {meaning.partOfSpeech}
                  </div>
                  <ol className="space-y-2 list-decimal list-inside text-xs text-slate-700">
                    {meaning.definitions.map((def, dIdx) => (
                      <li key={dIdx} className="leading-relaxed">
                        <span>{def.definition}</span>
                        {def.example && (
                          <p className="mt-1 pl-4 text-[11px] text-slate-500 font-serif-en italic">
                            “{def.example}”
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          )}

          {/* Save to Vocabulary Book Form */}
          <form
            onSubmit={handleSaveToVocab}
            className="pt-3 border-t border-slate-200 space-y-2.5"
          >
            <div className="text-xs font-semibold text-slate-800">记入生词笔记</div>
            <div>
              <label htmlFor="vocab-meaning-input" className="sr-only">
                释义
              </label>
              <input
                id="vocab-meaning-input"
                type="text"
                value={customMeaning}
                onChange={(e) => setCustomMeaning(e.target.value)}
                placeholder="自定义中文释义..."
                className="w-full px-3 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="vocab-note-input" className="sr-only">
                学习笔记
              </label>
              <input
                id="vocab-note-input"
                type="text"
                value={vocabNote}
                onChange={(e) => setVocabNote(e.target.value)}
                placeholder="添加学习笔记（搭配、词根或语境理解）..."
                className="w-full px-3 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <button
              type="submit"
              disabled={justAdded}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                justAdded || isAlreadySaved
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                  : 'bg-blue-700 text-white hover:bg-blue-800'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>已加入生词本</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isAlreadySaved ? '更新生词笔记' : '加入生词本'}</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
