import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  BookMarked,
  ChevronDown,
  DatabaseBackup,
  Eye,
  EyeOff,
  Highlighter,
  Search,
  Trash2,
} from 'lucide-react';
import type { Article, DisplayMode, HighlightColor, SentenceItem } from '../types/study';
import { computeArticleProgress, HIGHLIGHT_LABELS } from '../utils/textParser';
import { formatStorageSize } from '../utils/storageCore';
import { SentenceRow } from './SentenceRow';

interface SelectionPopoverState {
  sentence: SentenceItem;
  start: number;
  end: number;
  text: string;
  top: number;
  left: number;
  overlappingNote?: string;
  overlappingColor?: HighlightColor;
}

interface SentenceWorkspaceProps {
  articles: Article[];
  activeArticle: Article;
  activeSentenceId: string;
  flashSentenceId: string;
  displayMode: DisplayMode;
  activeWord?: string;
  storageBytes: number;
  onSelectArticle: (id: string) => void;
  onDeleteArticle: (id: string) => void;
  onChangeDisplayMode: (mode: DisplayMode) => void;
  onFocusSentence: (sentenceId: string) => void;
  onTranslationChange: (sentenceId: string, value: string) => void;
  onWordClick: (word: string, sentence: SentenceItem) => void;
  onAddHighlight: (
    sentenceId: string,
    start: number,
    end: number,
    text: string,
    color: HighlightColor,
    note: string
  ) => void;
  onUpdateHighlight: (sentenceId: string, highlightId: string, note: string, color: HighlightColor) => void;
  onDeleteHighlight: (sentenceId: string, highlightId: string) => void;
  onOpenImport: (tab?: 'article' | 'backup' | 'dictionary') => void;
  onExportBackup: () => void;
}

const POPOVER_COLORS: Array<{ id: HighlightColor; dot: string; keyHint: string }> = [
  { id: 'amber', dot: 'bg-amber-400', keyHint: '1' },
  { id: 'sky', dot: 'bg-sky-400', keyHint: '2' },
  { id: 'emerald', dot: 'bg-emerald-400', keyHint: '3' },
  { id: 'rose', dot: 'bg-rose-400', keyHint: '4' },
];

const QUICK_NOTE_TAGS = ['核心词汇', '固定搭配', '从句结构', '熟词僻义'];

export function SentenceWorkspace({
  articles,
  activeArticle,
  activeSentenceId,
  flashSentenceId,
  displayMode,
  activeWord,
  storageBytes,
  onSelectArticle,
  onDeleteArticle,
  onChangeDisplayMode,
  onFocusSentence,
  onTranslationChange,
  onWordClick,
  onAddHighlight,
  onUpdateHighlight,
  onDeleteHighlight,
  onOpenImport,
  onExportBackup,
}: SentenceWorkspaceProps) {
  const [selectionPopover, setSelectionPopover] = useState<SelectionPopoverState | null>(null);
  const [selectedColor, setSelectedColor] = useState<HighlightColor>('amber');
  const [noteInput, setNoteInput] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [showInlineNotes, setShowInlineNotes] = useState(true);
  const [articleMenuOpen, setArticleMenuOpen] = useState(false);

  const articleMenuRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const textareaRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const sentencesRef = useRef(activeArticle.sentences);
  sentencesRef.current = activeArticle.sentences;

  useEffect(() => {
    if (!articleMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (articleMenuRef.current && !articleMenuRef.current.contains(e.target as Node)) {
        setArticleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [articleMenuOpen]);

  const handleQuickHighlight = useCallback(
    (color: HighlightColor) => {
      if (!selectionPopover) return;
      onAddHighlight(
        selectionPopover.sentence.id,
        selectionPopover.start,
        selectionPopover.end,
        selectionPopover.text,
        color,
        selectionPopover.overlappingNote || ''
      );
      window.getSelection()?.removeAllRanges();
      setSelectionPopover(null);
    },
    [selectionPopover, onAddHighlight]
  );

  // Dismiss selection toolbar on scroll, outside click, Escape, or trigger 1-4 color shortcuts
  useEffect(() => {
    if (!selectionPopover) return;

    const handleScroll = () => setSelectionPopover(null);
    const handleMouseDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setSelectionPopover(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectionPopover(null);
        return;
      }
      if (!showNoteInput && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const targetColor = POPOVER_COLORS[idx]?.id;
        if (targetColor) {
          e.preventDefault();
          handleQuickHighlight(targetColor);
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectionPopover, showNoteInput, handleQuickHighlight]);

  const progress = useMemo(
    () => computeArticleProgress(activeArticle.sentences),
    [activeArticle.sentences]
  );

  const registerTextareaRef = useCallback(
    (sentenceId: string, el: HTMLTextAreaElement | null) => {
      if (el) {
        textareaRefs.current.set(sentenceId, el);
      } else {
        textareaRefs.current.delete(sentenceId);
      }
    },
    []
  );

  const handleJumpNextSentence = useCallback(
    (currentIndex: number) => {
      const next = sentencesRef.current[currentIndex + 1];
      if (!next) return;
      onFocusSentence(next.id);
      const el = textareaRefs.current.get(next.id);
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    },
    [onFocusSentence]
  );

  const handleTextSelect = useCallback(
    (
      sentence: SentenceItem,
      start: number,
      end: number,
      selectedText: string,
      rect: DOMRect
    ) => {
      const clampedLeft = Math.min(Math.max(rect.left + rect.width / 2, 175), window.innerWidth - 185);
      const top = Math.max(rect.top - 10, 72);
      const existingOverlap = sentence.highlights.find(
        (h) => !(h.end <= start || h.start >= end)
      );
      setSelectionPopover({
        sentence,
        start,
        end,
        text: selectedText,
        top,
        left: clampedLeft,
        overlappingNote: existingOverlap?.note,
        overlappingColor: existingOverlap?.color,
      });
      setSelectedColor(existingOverlap?.color || 'amber');
      setNoteInput(existingOverlap?.note || '');
      setShowNoteInput(false);
    },
    []
  );

  const handleSubmitNote = (e: FormEvent) => {
    e.preventDefault();
    if (!selectionPopover) return;
    onAddHighlight(
      selectionPopover.sentence.id,
      selectionPopover.start,
      selectionPopover.end,
      selectionPopover.text,
      selectedColor,
      noteInput.trim()
    );
    window.getSelection()?.removeAllRanges();
    setSelectionPopover(null);
    setNoteInput('');
    setShowNoteInput(false);
  };

  const handleLookupSelected = () => {
    if (!selectionPopover) return;
    onWordClick(selectionPopover.text, selectionPopover.sentence);
    window.getSelection()?.removeAllRanges();
    setSelectionPopover(null);
  };

  const appendQuickTag = (tag: string) => {
    setNoteInput((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return `${tag}：`;
      if (trimmed.includes(tag)) return prev;
      return `${trimmed} · ${tag}`;
    });
  };

  const normalizedActiveWord = activeWord?.toLowerCase() || '';

  return (
    <section
      aria-label="逐行精读与翻译工作区"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Workspace Toolbar */}
      <div className="px-5 sm:px-7 py-4 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
        {/* Article Switcher */}
        <div ref={articleMenuRef} className="relative flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setArticleMenuOpen((prev) => !prev)}
            aria-expanded={articleMenuOpen}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors max-w-[280px] sm:max-w-[340px] cursor-pointer"
          >
            <BookMarked className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
            <span className="truncate">{activeArticle.title}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          </button>

          {articleMenuOpen && (
            <div
              role="menu"
              className="absolute left-0 top-full mt-1.5 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-30 py-1.5"
            >
              <div className="px-3 py-1.5 flex items-center justify-between text-[11px] font-medium text-slate-400">
                <span>已保存的文章 ({articles.length})</span>
                <span className="tabular-nums">本地占用 {formatStorageSize(storageBytes)}</span>
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                {articles.map((art) => {
                  const p = computeArticleProgress(art.sentences);
                  const isCurrent = art.id === activeArticle.id;
                  return (
                    <div
                      key={art.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${
                        isCurrent ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectArticle(art.id);
                          setArticleMenuOpen(false);
                        }}
                        className="flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <div className={`font-medium truncate ${isCurrent ? 'text-blue-800' : 'text-slate-800'}`}>
                          {art.title}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {p.translated}/{p.total} 句已译 · {p.highlightCount} 处批注
                        </div>
                      </button>
                      {articles.length > 1 && (
                        <button
                          type="button"
                          aria-label={`删除文章 ${art.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteArticle(art.id);
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-slate-100 mt-1 pt-1.5 px-3 pb-1 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setArticleMenuOpen(false);
                    onOpenImport('article');
                  }}
                  className="w-full py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                >
                  + 导入新英文文本
                </button>
                <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setArticleMenuOpen(false);
                      onExportBackup();
                    }}
                    className="py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                  >
                    导出备份
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setArticleMenuOpen(false);
                      onOpenImport('backup');
                    }}
                    className="inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                  >
                    <DatabaseBackup className="w-3 h-3" aria-hidden="true" />
                    <span>恢复备份</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setArticleMenuOpen(false);
                      onOpenImport('dictionary');
                    }}
                    className="py-1.5 text-[11px] font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                  >
                    离线词库
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Display Mode & Inline Notes Toggle */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowInlineNotes((prev) => !prev)}
            title={showInlineNotes ? '隐藏句内批注摘要条' : '显示句内批注摘要条'}
            aria-pressed={showInlineNotes}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              showInlineNotes
                ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                : 'bg-slate-100 text-slate-500 border-transparent hover:text-slate-800'
            }`}
          >
            {showInlineNotes ? (
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">批注摘要</span>
          </button>

          <div
            role="tablist"
            aria-label="阅读与翻译视图模式"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
          >
            {(
              [
                { id: 'bilingual', label: '双语对照' },
                { id: 'reading', label: '纯英阅读' },
                { id: 'quiz', label: '遮盖自测' },
              ] as const
            ).map((tab) => {
              const active = displayMode === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => onChangeDisplayMode(tab.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Subtle Progress Hairline Bar */}
      <div className="px-5 sm:px-7 py-2.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-slate-500">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="tabular-nums whitespace-nowrap">
            共 {progress.total} 句 · 已译 {progress.translated} 句
          </span>
          <span aria-hidden="true" className="text-slate-300 hidden sm:inline">·</span>
          <span className="tabular-nums whitespace-nowrap hidden sm:inline">
            文内划线 {progress.highlightCount} 处
          </span>
        </div>
        <div className="flex items-center gap-2.5 shrink-0 ml-auto">
          <div className="w-20 sm:w-32 h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-200"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
          <span className="font-mono text-[11px] font-medium text-slate-700 tabular-nums w-9 text-right">
            {progress.percentage}%
          </span>
        </div>
      </div>

      {/* Sentence Rows */}
      <div>
        {activeArticle.sentences.map((sentence, idx) => {
          const prevSentence = activeArticle.sentences[idx - 1];
          const showParagraphBreak =
            idx > 0 && prevSentence && prevSentence.paragraphIndex !== sentence.paragraphIndex;
          const rowActiveWord =
            normalizedActiveWord && sentence.english.toLowerCase().includes(normalizedActiveWord)
              ? activeWord
              : undefined;

          return (
            <SentenceRow
              key={sentence.id}
              index={idx}
              sentence={sentence}
              isActive={sentence.id === activeSentenceId}
              isFlashHighlighted={sentence.id === flashSentenceId}
              displayMode={displayMode}
              showInlineNotes={showInlineNotes}
              showParagraphBreak={Boolean(showParagraphBreak)}
              activeWord={rowActiveWord}
              onFocusSentence={onFocusSentence}
              onTranslationChange={onTranslationChange}
              onWordClick={onWordClick}
              onTextSelect={handleTextSelect}
              onUpdateHighlight={onUpdateHighlight}
              onDeleteHighlight={onDeleteHighlight}
              onJumpNextSentence={handleJumpNextSentence}
              registerTextareaRef={registerTextareaRef}
            />
          );
        })}
      </div>

      {/* Floating Selection Toolbar for Highlighting & Dictionary Lookup */}
      {selectionPopover && (
        <div
          ref={popoverRef}
          style={{
            top: `${selectionPopover.top}px`,
            left: `${selectionPopover.left}px`,
            transform: 'translate(-50%, -100%)',
          }}
          className="fixed z-40 bg-slate-900 text-white rounded-xl shadow-xl border border-slate-700 p-2 min-w-[270px] max-w-[350px]"
          onMouseDown={(e) => e.stopPropagation()}
        >
          {!showNoteInput ? (
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1.5 px-1.5">
                {POPOVER_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    title={`${HIGHLIGHT_LABELS[c.id]}（快捷键 ${c.keyHint}）`}
                    aria-label={`使用${HIGHLIGHT_LABELS[c.id]}划线`}
                    onClick={() => handleQuickHighlight(c.id)}
                    className={`w-5 h-5 rounded-full ${c.dot} hover:scale-110 transition-transform cursor-pointer`}
                  />
                ))}
              </div>
              <div className="w-px h-4 bg-slate-700" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setShowNoteInput(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-100 hover:bg-slate-800 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Highlighter className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{selectionPopover.overlappingNote ? '更新批注' : '划线批注'}</span>
              </button>
              <button
                type="button"
                onClick={handleLookupSelected}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-slate-800 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>查词</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectionPopover(null)}
                aria-label="关闭选择工具条"
                className="px-1.5 py-1 text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                ×
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitNote} className="space-y-2.5 p-1">
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                <span className="truncate max-w-[175px]">“{selectionPopover.text}”</span>
                <div className="flex items-center gap-1">
                  {POPOVER_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      title={HIGHLIGHT_LABELS[c.id]}
                      aria-label={`选择${HIGHLIGHT_LABELS[c.id]}`}
                      onClick={() => setSelectedColor(c.id)}
                      className={`w-4 h-4 rounded-full ${c.dot} cursor-pointer ${
                        selectedColor === c.id ? 'ring-2 ring-white' : 'opacity-65'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {QUICK_NOTE_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => appendQuickTag(tag)}
                    className="px-2 py-0.5 text-[11px] text-slate-200 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer"
                  >
                    + {tag}
                  </button>
                ))}
              </div>

              <input
                type="text"
                autoFocus
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="输入批注内容（例如：固定搭配 / 从句结构）..."
                className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-white rounded-md focus:outline-none"
              />
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectionPopover(null)}
                  className="px-2.5 py-1 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-3 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
                >
                  保存批注
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
