import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, EyeOff, MessageSquarePlus, Pencil, Search, Trash2, X } from 'lucide-react';
import type { DisplayMode, HighlightAnnotation, HighlightColor, SentenceItem } from '../types/study';
import { buildTextSegments, cleanClickedWord, HIGHLIGHT_LABELS } from '../utils/textParser';

interface SentenceRowProps {
  index: number;
  sentence: SentenceItem;
  isActive: boolean;
  isFlashHighlighted: boolean;
  displayMode: DisplayMode;
  showInlineNotes: boolean;
  showParagraphBreak: boolean;
  activeWord?: string;
  onFocusSentence: (sentenceId: string) => void;
  onTranslationChange: (sentenceId: string, value: string) => void;
  onWordClick: (word: string, sentence: SentenceItem) => void;
  onTextSelect: (
    sentence: SentenceItem,
    start: number,
    end: number,
    selectedText: string,
    rect: DOMRect
  ) => void;
  onUpdateHighlight: (sentenceId: string, highlightId: string, note: string, color: HighlightColor) => void;
  onDeleteHighlight: (sentenceId: string, highlightId: string) => void;
  onJumpNextSentence: (currentIndex: number) => void;
  registerTextareaRef: (sentenceId: string, el: HTMLTextAreaElement | null) => void;
}

const HIGHLIGHT_STYLE_MAP: Record<HighlightColor, string> = {
  amber: 'bg-amber-200/75 text-slate-900 underline decoration-amber-600/60 decoration-2 underline-offset-4',
  sky: 'bg-sky-200/75 text-slate-900 underline decoration-sky-600/60 decoration-2 underline-offset-4',
  emerald: 'bg-emerald-200/75 text-slate-900 underline decoration-emerald-600/60 decoration-2 underline-offset-4',
  rose: 'bg-rose-200/75 text-slate-900 underline decoration-rose-600/60 decoration-2 underline-offset-4',
};

const COLOR_DOT_MAP: Record<HighlightColor, string> = {
  amber: 'bg-amber-400',
  sky: 'bg-sky-400',
  emerald: 'bg-emerald-400',
  rose: 'bg-rose-400',
};

const QUICK_TAGS = ['核心词汇', '固定搭配', '从句结构', '熟词僻义', '长难句拆解'];

export const SentenceRow = memo(function SentenceRow({
  index,
  sentence,
  isActive,
  isFlashHighlighted,
  displayMode,
  showInlineNotes,
  showParagraphBreak,
  activeWord,
  onFocusSentence,
  onTranslationChange,
  onWordClick,
  onTextSelect,
  onUpdateHighlight,
  onDeleteHighlight,
  onJumpNextSentence,
  registerTextareaRef,
}: SentenceRowProps) {
  const textContainerRef = useRef<HTMLParagraphElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [quizRevealed, setQuizRevealed] = useState(false);
  const [editingHighlight, setEditingHighlight] = useState<HighlightAnnotation | null>(null);
  const [editingNote, setEditingNote] = useState('');
  const [editingColor, setEditingColor] = useState<HighlightColor>('amber');

  const isTranslated = sentence.translation.trim().length > 0;
  const lineNumber = String(index + 1).padStart(2, '0');

  // Auto-resize textarea height cleanly on text changes and width resizes without triggering ResizeObserver loops
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;

    let rafId = 0;
    let lastWidth = el.clientWidth;

    const adjustHeight = () => {
      el.style.height = 'auto';
      const nextHeight = `${Math.max(44, el.scrollHeight)}px`;
      if (el.style.height !== nextHeight) {
        el.style.height = nextHeight;
      }
    };

    adjustHeight();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const nextWidth = entry ? Math.round(entry.contentRect.width) : el.clientWidth;
      if (nextWidth === lastWidth) return;
      lastWidth = nextWidth;
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        adjustHeight();
      });
    });

    observer.observe(el);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [sentence.translation, displayMode, quizRevealed]);

  useEffect(() => {
    if (displayMode !== 'quiz') {
      setQuizRevealed(false);
    }
  }, [displayMode]);

  // Close anchored highlight popover on Escape or outside click
  useEffect(() => {
    if (!editingHighlight) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingHighlight(null);
      }
    };
    const handleOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setEditingHighlight(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [editingHighlight]);

  const handleSelectionCapture = () => {
    const container = textContainerRef.current;
    if (!container) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;

    const range = selection.getRangeAt(0);
    if (!container.contains(range.startContainer) || !container.contains(range.endContainer)) {
      return;
    }

    const rawSelected = selection.toString();
    if (!rawSelected.trim()) return;

    const preRange = document.createRange();
    preRange.selectNodeContents(container);
    preRange.setEnd(range.startContainer, range.startOffset);
    const rawStart = preRange.toString().length;
    const leadingSpaces = rawSelected.length - rawSelected.trimStart().length;
    const trailingSpaces = rawSelected.length - rawSelected.trimEnd().length;
    const start = rawStart + leadingSpaces;
    const end = rawStart + rawSelected.length - trailingSpaces;
    const trimmed = sentence.english.slice(start, end);

    if (end > start && trimmed.trim().length > 0) {
      const rect = range.getBoundingClientRect();
      onTextSelect(sentence, start, end, trimmed, rect);
    }
  };

  const segments = useMemo(
    () => buildTextSegments(sentence.english, sentence.highlights),
    [sentence.english, sentence.highlights]
  );

  const renderedSegments = useMemo(() => {
    const renderInteractiveWords = (segmentText: string, segStart: number) => {
      const parts = segmentText.split(/([A-Za-z'-]+)/);
      return parts.map((part, i) => {
        if (!part) return null;
        const isWord = /^[A-Za-z][A-Za-z'-]*$/.test(part);
        if (!isWord) {
          return <span key={`${segStart}-${i}`}>{part}</span>;
        }
        const normalized = cleanClickedWord(part).toLowerCase();
        const isSelectedWord = activeWord && normalized === activeWord.toLowerCase();
        return (
          <span
            key={`${segStart}-${i}`}
            onClick={(e) => {
              const sel = window.getSelection();
              if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) {
                return;
              }
              e.stopPropagation();
              onFocusSentence(sentence.id);
              if (normalized) {
                onWordClick(normalized, sentence);
              }
            }}
            className={`cursor-pointer rounded-[3px] transition-colors ${
              isSelectedWord
                ? 'bg-blue-100 text-blue-900 underline decoration-blue-500 decoration-2 underline-offset-4'
                : 'hover:bg-slate-200/70'
            }`}
          >
            {part}
          </span>
        );
      });
    };

    return segments.map((seg) => {
      if (!seg.highlight) {
        return (
          <span key={`${seg.start}-${seg.end}`}>
            {renderInteractiveWords(seg.text, seg.start)}
          </span>
        );
      }
      const hl = seg.highlight;
      return (
        <mark
          key={hl.id}
          onClick={(e) => {
            const sel = window.getSelection();
            if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) {
              return;
            }
            e.stopPropagation();
            setEditingHighlight(hl);
            setEditingNote(hl.note);
            setEditingColor(hl.color);
            onFocusSentence(sentence.id);
          }}
          title={hl.note ? `${HIGHLIGHT_LABELS[hl.color]}：${hl.note}` : '点击查看或编辑批注'}
          className={`cursor-pointer rounded-[3px] px-0.5 transition-shadow ${HIGHLIGHT_STYLE_MAP[hl.color]} ${
            editingHighlight?.id === hl.id ? 'ring-2 ring-blue-600' : ''
          }`}
        >
          {seg.text}
        </mark>
      );
    });
  }, [segments, activeWord, sentence, editingHighlight?.id, onFocusSentence, onWordClick]);

  const openHighlightEditor = (hl: HighlightAnnotation) => {
    setEditingHighlight(hl);
    setEditingNote(hl.note);
    setEditingColor(hl.color);
    onFocusSentence(sentence.id);
  };

  const saveHighlightEdit = () => {
    if (!editingHighlight) return;
    onUpdateHighlight(sentence.id, editingHighlight.id, editingNote.trim(), editingColor);
    setEditingHighlight(null);
  };

  const appendQuickTag = (tag: string) => {
    setEditingNote((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return `${tag}：`;
      if (trimmed.includes(tag)) return prev;
      return `${trimmed} · ${tag}`;
    });
  };

  return (
    <article
      id={`sentence-row-${sentence.id}`}
      data-testid="sentence-row"
      onClick={() => onFocusSentence(sentence.id)}
      className={`group relative px-5 sm:px-7 py-5 border-b border-slate-200/80 transition-colors ${
        isActive || editingHighlight ? 'sentence-row-active' : 'sentence-row-perf'
      } ${showParagraphBreak ? 'border-t-2 border-t-slate-200/90' : ''} ${
        isFlashHighlighted
          ? 'bg-blue-50/70 ring-2 ring-inset ring-blue-500/40'
          : isActive
            ? 'bg-blue-50/35'
            : 'hover:bg-slate-50/70'
      }`}
    >
      <div className="flex items-start gap-4">
        {/* Line Index Column */}
        <div className="pt-1.5 flex flex-col items-center gap-1.5 shrink-0 w-7">
          <span
            className={`font-mono text-xs font-medium tabular-nums ${
              isActive ? 'text-blue-700' : 'text-slate-400'
            }`}
          >
            {lineNumber}
          </span>
          {isTranslated && (
            <span
              title="已填写译文"
              aria-label={`第 ${lineNumber} 句已翻译`}
              className="text-emerald-600"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          )}
        </div>

        {/* Main Sentence + Translation Body */}
        <div className="flex-1 min-w-0 space-y-3 relative">
          {/* English Source Sentence (click word to lookup, drag to highlight/annotate) */}
          <p
            ref={textContainerRef}
            data-sentence-text="true"
            onMouseUp={handleSelectionCapture}
            onTouchEnd={() => setTimeout(handleSelectionCapture, 40)}
            className="font-serif-en text-[18px] sm:text-[19px] leading-[1.78] text-slate-900 select-text"
          >
            {renderedSegments}
          </p>

          {/* Anchored Popover Editor (zero layout shift when inspecting/editing a mark) */}
          {editingHighlight && (
            <div
              ref={popoverRef}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={`编辑批注 ${editingHighlight.text}`}
              className="relative z-30 p-3.5 rounded-xl bg-white border border-slate-300 shadow-lg space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${COLOR_DOT_MAP[editingColor]}`} />
                  <span className="text-xs font-semibold text-slate-900 truncate">
                    “{editingHighlight.text}”
                  </span>
                  <span className="text-[11px] text-slate-500 shrink-0">
                    {HIGHLIGHT_LABELS[editingColor]}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(['amber', 'sky', 'emerald', 'rose'] as HighlightColor[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      title={HIGHLIGHT_LABELS[c]}
                      aria-label={`选择${HIGHLIGHT_LABELS[c]}颜色`}
                      onClick={() => setEditingColor(c)}
                      className={`w-4 h-4 rounded-full ${COLOR_DOT_MAP[c]} cursor-pointer transition-transform ${
                        editingColor === c ? 'ring-2 ring-offset-1 ring-slate-800 scale-110' : 'opacity-70 hover:opacity-100'
                      }`}
                    />
                  ))}
                  <button
                    type="button"
                    aria-label="关闭批注编辑"
                    onClick={() => setEditingHighlight(null)}
                    className="ml-1 p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Quick Study Tags */}
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => appendQuickTag(tag)}
                    className="px-2 py-0.5 text-[11px] text-slate-600 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 rounded transition-colors cursor-pointer"
                  >
                    + {tag}
                  </button>
                ))}
              </div>

              <input
                type="text"
                autoFocus
                value={editingNote}
                onChange={(e) => setEditingNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveHighlightEdit();
                  if (e.key === 'Escape') setEditingHighlight(null);
                }}
                placeholder="写下语法结构、词义辨析或翻译思路..."
                className="w-full px-3 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const cleaned = cleanClickedWord(editingHighlight.text.split(/\s+/)[0] || '');
                    if (cleaned) onWordClick(cleaned, sentence);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  <Search className="w-3 h-3" aria-hidden="true" />
                  <span>查词典</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteHighlight(sentence.id, editingHighlight.id);
                      setEditingHighlight(null);
                    }}
                    className="px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                  >
                    删除划线
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingHighlight(null)}
                    className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={saveHighlightEdit}
                    className="px-3 py-1 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
                  >
                    保存
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Compact Inline Note Summary Strip (toggleable for distraction-free reading) */}
          {showInlineNotes && sentence.highlights.length > 0 && (
            <div className="space-y-1.5 pt-0.5">
              {sentence.highlights.map((hl) => (
                <div
                  key={hl.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    openHighlightEditor(hl);
                  }}
                  className="flex items-baseline justify-between gap-3 text-xs text-slate-600 py-1 px-2.5 rounded-md bg-slate-100/80 hover:bg-slate-100 cursor-pointer transition-colors"
                >
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span
                      className={`inline-block w-2 h-2 rounded-full shrink-0 translate-y-[-1px] ${COLOR_DOT_MAP[hl.color]}`}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-slate-800 shrink-0 max-w-[180px] truncate">
                      {hl.text}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-600 truncate">
                      {hl.note || `${HIGHLIGHT_LABELS[hl.color]}（点击补充批注）`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 opacity-70 group-hover:opacity-100">
                    <button
                      type="button"
                      aria-label={`编辑批注 ${hl.text}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openHighlightEditor(hl);
                      }}
                      className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`删除划线 ${hl.text}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteHighlight(sentence.id, hl.id);
                      }}
                      className="p-1 text-slate-500 hover:text-rose-600 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Translation Input / Display Area */}
          {displayMode === 'bilingual' && (
            <div className="relative">
              <textarea
                ref={(el) => {
                  textareaRef.current = el;
                  registerTextareaRef(sentence.id, el);
                }}
                rows={1}
                aria-label={`第 ${lineNumber} 句中文翻译`}
                value={sentence.translation}
                onFocus={() => onFocusSentence(sentence.id)}
                onChange={(e) => onTranslationChange(sentence.id, e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    onJumpNextSentence(index);
                  }
                }}
                placeholder="输入该句中文译文..."
                className={`w-full min-h-[44px] px-3.5 py-2.5 text-[15px] leading-relaxed text-slate-800 placeholder:text-slate-400 rounded-lg border transition-colors resize-none focus:outline-none ${
                  isActive
                    ? 'bg-white border-blue-300 ring-2 ring-blue-600/15'
                    : 'bg-slate-50/70 border-slate-200/90 hover:border-slate-300 focus:bg-white focus:border-blue-400'
                }`}
              />
            </div>
          )}

          {displayMode === 'quiz' && (
            <div className="pt-0.5">
              {quizRevealed ? (
                <div className="flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[15px] leading-relaxed text-slate-800">
                    {sentence.translation.trim() || '（该句尚未填写译文，可切回双语对照模式补充）'}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setQuizRevealed(false);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-md shrink-0 cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>遮盖</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setQuizRevealed(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-blue-700 bg-slate-100 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isTranslated ? '点击查看我的译文' : '暂无译文（点击确认）'}</span>
                </button>
              )}
            </div>
          )}

          {/* Subtle quick action hint on active row */}
          {isActive && displayMode === 'bilingual' && sentence.highlights.length === 0 && (
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 select-none">
              <MessageSquarePlus className="w-3 h-3" aria-hidden="true" />
              <span>提示：单击单词查词，选中英文片段可划线批注（支持快捷键 1-4 快速上色）</span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
});
