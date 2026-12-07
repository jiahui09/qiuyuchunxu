import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { VocabEntry, VocabSubMode } from '../types/study';
import { buildReviewQueue, filterVocabulary } from '../utils/textParser';
import { playWordAudio } from '../services/dictionary';

interface VocabularyPanelProps {
  vocabList: VocabEntry[];
  onToggleMastered: (id: string) => void;
  onRecordReview: (id: string, mastered: boolean) => void;
  onDeleteVocab: (id: string) => void;
  onAddManualVocab: (payload: { word: string; meaning: string; note: string }) => void;
  onJumpToSentence: (articleId?: string, sentenceId?: string) => void;
  onLookupWord: (word: string) => void;
}

export function VocabularyPanel({
  vocabList,
  onToggleMastered,
  onRecordReview,
  onDeleteVocab,
  onAddManualVocab,
  onJumpToSentence,
  onLookupWord,
}: VocabularyPanelProps) {
  const [subMode, setSubMode] = useState<VocabSubMode>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'learning' | 'mastered'>('all');
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualWord, setManualWord] = useState('');
  const [manualMeaning, setManualMeaning] = useState('');
  const [manualNote, setManualNote] = useState('');

  // Flashcard Review state
  const [reviewQueue, setReviewQueue] = useState<VocabEntry[]>([]);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [cardRevealed, setCardRevealed] = useState(false);

  const filtered = filterVocabulary(vocabList, searchQuery, statusFilter);
  const unmasteredCount = vocabList.filter((v) => !v.mastered).length;
  const masteredCount = vocabList.length - unmasteredCount;

  const startReviewSession = () => {
    const queue = buildReviewQueue(vocabList);
    setReviewQueue(queue);
    setReviewIndex(0);
    setCardRevealed(false);
    setSubMode('review');
  };

  const handleReviewAnswer = (mastered: boolean) => {
    const current = reviewQueue[reviewIndex];
    if (!current) return;
    onRecordReview(current.id, mastered);
    setCardRevealed(false);
    setReviewIndex((prev) => prev + 1);
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!manualWord.trim() || !manualMeaning.trim()) return;
    onAddManualVocab({
      word: manualWord.trim(),
      meaning: manualMeaning.trim(),
      note: manualNote.trim(),
    });
    setManualWord('');
    setManualMeaning('');
    setManualNote('');
    setShowManualForm(false);
  };

  return (
    <div className="p-5 space-y-4">
      {/* Sub-mode Switcher: Vocab List vs Flashcard Review */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setSubMode('list')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subMode === 'list'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            生词笔记 ({vocabList.length})
          </button>
          <button
            type="button"
            onClick={startReviewSession}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subMode === 'review'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            卡片回顾
          </button>
        </div>

        {subMode === 'list' && (
          <button
            type="button"
            onClick={() => setShowManualForm((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>手动添加</span>
          </button>
        )}
      </div>

      {/* LIST MODE */}
      {subMode === 'list' && (
        <div className="space-y-3">
          {showManualForm && (
            <form
              onSubmit={handleManualSubmit}
              className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5"
            >
              <input
                type="text"
                value={manualWord}
                onChange={(e) => setManualWord(e.target.value)}
                placeholder="英文单词或短语（必填）"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="text"
                value={manualMeaning}
                onChange={(e) => setManualMeaning(e.target.value)}
                placeholder="中文释义（必填）"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="text"
                value={manualNote}
                onChange={(e) => setManualNote(e.target.value)}
                placeholder="记忆笔记或例句（可选）"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualForm(false)}
                  className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-200 rounded-md cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
                >
                  保存生词
                </button>
              </div>
            </form>
          )}

          {/* Filter & Search Bar */}
          <div className="space-y-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="筛选生词本"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索单词、释义或笔记..."
                className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-500">
              {(
                [
                  { id: 'all', label: `全部 (${vocabList.length})` },
                  { id: 'learning', label: `待巩固 (${unmasteredCount})` },
                  { id: 'mastered', label: `已掌握 (${masteredCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`py-0.5 tabular-nums transition-colors cursor-pointer ${
                    statusFilter === f.id
                      ? 'text-blue-700 font-semibold underline underline-offset-4'
                      : 'hover:text-slate-800'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Vocabulary Items */}
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 space-y-1">
              <p>暂无匹配的生词记录</p>
              <p>点击左侧文章中的任意单词查词后即可加入生词本。</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto pr-1">
              {filtered.map((entry) => (
                <div key={entry.id} className="py-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onLookupWord(entry.word)}
                          className="font-serif-en text-base font-semibold text-slate-900 hover:text-blue-700 cursor-pointer"
                        >
                          {entry.word}
                        </button>
                        {entry.phonetic && (
                          <span className="font-mono text-[11px] text-slate-500">
                            {entry.phonetic}
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label={`朗读 ${entry.word}`}
                          onClick={() => playWordAudio(entry.word)}
                          className="text-slate-400 hover:text-blue-700 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="text-xs font-medium text-slate-700 mt-0.5">
                        {entry.meaning}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleMastered(entry.id)}
                        aria-label={entry.mastered ? `将 ${entry.word} 标为待巩固` : `将 ${entry.word} 标为已掌握`}
                        title={entry.mastered ? '已掌握（点击标为待巩固）' : '标记为已掌握'}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          entry.mastered
                            ? 'text-emerald-600 hover:bg-emerald-50'
                            : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {entry.mastered ? (
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Circle className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteVocab(entry.id)}
                        aria-label={`删除生词 ${entry.word}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {entry.note && (
                    <p className="text-xs text-slate-600 leading-relaxed">{entry.note}</p>
                  )}

                  {entry.contextSentence && (
                    <div className="flex items-start justify-between gap-2 text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-md">
                      <span className="font-serif-en italic line-clamp-2">
                        {entry.contextSentence}
                      </span>
                      {entry.sentenceId && (
                        <button
                          type="button"
                          onClick={() => onJumpToSentence(entry.articleId, entry.sentenceId)}
                          aria-label={`定位 ${entry.word} 所在原句`}
                          className="text-blue-700 hover:underline shrink-0 inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <span>原句</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REVIEW FLASHCARD MODE */}
      {subMode === 'review' && (
        <div className="space-y-4">
          {reviewQueue.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">生词本暂无词汇</p>
              <p className="text-xs text-slate-500">先在文章中查词并添加生词，即可开始记忆回顾。</p>
            </div>
          ) : reviewIndex >= reviewQueue.length ? (
            <div className="py-8 px-4 text-center rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="text-base font-semibold text-slate-900">本轮生词回顾完成</div>
              <p className="text-xs text-slate-600 tabular-nums">
                已复习 {reviewQueue.length} 个词条 · 当前已掌握 {masteredCount}/{vocabList.length} 词
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={startReviewSession}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>再来一轮</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubMode('list')}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  返回列表
                </button>
              </div>
            </div>
          ) : (
            (() => {
              const card = reviewQueue[reviewIndex];
              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                    <span>待回顾进度</span>
                    <span>
                      {reviewIndex + 1} / {reviewQueue.length}
                    </span>
                  </div>

                  <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-serif-en text-2xl font-semibold text-slate-900">
                          {card.word}
                        </div>
                        {card.phonetic && (
                          <div className="font-mono text-xs text-slate-500 mt-1">
                            {card.phonetic}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => playWordAudio(card.word)}
                        aria-label={`朗读 ${card.word}`}
                        className="p-2 text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-blue-700 cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    {card.contextSentence && (
                      <p className="text-xs font-serif-en italic text-slate-600 leading-relaxed pt-2 border-t border-slate-200/80">
                        “{card.contextSentence}”
                      </p>
                    )}

                    {cardRevealed ? (
                      <div className="pt-3 border-t border-slate-200 space-y-2">
                        <div className="text-sm font-semibold text-slate-900">{card.meaning}</div>
                        {card.note && (
                          <p className="text-xs text-slate-600 leading-relaxed">{card.note}</p>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCardRevealed(true)}
                        className="w-full py-2.5 text-xs font-semibold text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                      >
                        显示中文释义与笔记
                      </button>
                    )}
                  </div>

                  {cardRevealed && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleReviewAnswer(false)}
                        className="py-2.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg transition-colors cursor-pointer"
                      >
                        还需巩固
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewAnswer(true)}
                        className="py-2.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer"
                      >
                        已掌握
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}
