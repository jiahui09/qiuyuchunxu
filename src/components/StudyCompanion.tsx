import { BookOpen, Highlighter, Library } from 'lucide-react';
import type {
  CompanionTab,
  DictionaryResult,
  HighlightColor,
  SentenceItem,
  VocabEntry,
} from '../types/study';
import { DictionaryPanel } from './DictionaryPanel';
import { VocabularyPanel } from './VocabularyPanel';
import { AnnotationsPanel } from './AnnotationsPanel';

interface StudyCompanionProps {
  activeTab: CompanionTab;
  onChangeTab: (tab: CompanionTab) => void;
  queryWord: string;
  contextSentence?: SentenceItem;
  dictResult: DictionaryResult | null;
  dictLoading: boolean;
  dictError: string;
  vocabList: VocabEntry[];
  sentences: SentenceItem[];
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
  onToggleMastered: (id: string) => void;
  onRecordReview: (id: string, mastered: boolean) => void;
  onDeleteVocab: (id: string) => void;
  onAddManualVocab: (payload: { word: string; meaning: string; note: string }) => void;
  onJumpToSentence: (articleId?: string, sentenceId?: string) => void;
  onUpdateHighlight: (sentenceId: string, highlightId: string, note: string, color: HighlightColor) => void;
  onDeleteHighlight: (sentenceId: string, highlightId: string) => void;
  onOpenDictManager?: () => void;
}

export function StudyCompanion({
  activeTab,
  onChangeTab,
  queryWord,
  contextSentence,
  dictResult,
  dictLoading,
  dictError,
  vocabList,
  sentences,
  onSearchWord,
  onAddVocab,
  onToggleMastered,
  onRecordReview,
  onDeleteVocab,
  onAddManualVocab,
  onJumpToSentence,
  onUpdateHighlight,
  onDeleteHighlight,
  onOpenDictManager,
}: StudyCompanionProps) {
  const annotationCount = sentences.reduce((acc, s) => acc + s.highlights.length, 0);
  const isAlreadySaved = Boolean(
    queryWord && vocabList.some((v) => v.word.toLowerCase() === queryWord.toLowerCase())
  );

  const tabs: Array<{ id: CompanionTab; label: string; icon: typeof BookOpen; count?: number }> = [
    { id: 'dictionary', label: '查词词典', icon: BookOpen },
    { id: 'vocabulary', label: '生词回顾', icon: Library, count: vocabList.length },
    { id: 'annotations', label: '全文批注', icon: Highlighter, count: annotationCount },
  ];

  return (
    <aside
      aria-label="词典、生词回顾与批注面板"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden lg:sticky lg:top-20"
    >
      {/* Companion Tab Navigation */}
      <div role="tablist" aria-label="辅助学习工具切换" className="grid grid-cols-3 border-b border-slate-200 bg-slate-50/60">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => onChangeTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 py-3 px-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-blue-700 text-blue-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="tabular-nums text-[11px] font-normal text-slate-400">
                  ({tab.count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'dictionary' && (
          <DictionaryPanel
            queryWord={queryWord}
            contextSentence={contextSentence}
            result={dictResult}
            loading={dictLoading}
            error={dictError}
            isAlreadySaved={isAlreadySaved}
            onSearchWord={onSearchWord}
            onAddVocab={onAddVocab}
            onOpenDictManager={onOpenDictManager}
          />
        )}

        {activeTab === 'vocabulary' && (
          <VocabularyPanel
            vocabList={vocabList}
            onToggleMastered={onToggleMastered}
            onRecordReview={onRecordReview}
            onDeleteVocab={onDeleteVocab}
            onAddManualVocab={onAddManualVocab}
            onJumpToSentence={onJumpToSentence}
            onLookupWord={(word) => {
              onChangeTab('dictionary');
              onSearchWord(word);
            }}
          />
        )}

        {activeTab === 'annotations' && (
          <AnnotationsPanel
            sentences={sentences}
            onJumpToSentence={(sentenceId) => onJumpToSentence(undefined, sentenceId)}
            onUpdateHighlight={onUpdateHighlight}
            onDeleteHighlight={onDeleteHighlight}
          />
        )}
      </div>
    </aside>
  );
}
