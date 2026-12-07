import { useMemo, useState } from 'react';
import { ExternalLink, Highlighter, Pencil, Search, Trash2 } from 'lucide-react';
import type { HighlightColor, SentenceItem } from '../types/study';
import { HIGHLIGHT_LABELS } from '../utils/textParser';

interface AnnotationsPanelProps {
  sentences: SentenceItem[];
  onJumpToSentence: (sentenceId: string) => void;
  onUpdateHighlight: (sentenceId: string, highlightId: string, note: string, color: HighlightColor) => void;
  onDeleteHighlight: (sentenceId: string, highlightId: string) => void;
}

const COLOR_DOT_MAP: Record<HighlightColor, string> = {
  amber: 'bg-amber-400',
  sky: 'bg-sky-400',
  emerald: 'bg-emerald-400',
  rose: 'bg-rose-400',
};

export function AnnotationsPanel({
  sentences,
  onJumpToSentence,
  onUpdateHighlight,
  onDeleteHighlight,
}: AnnotationsPanelProps) {
  const [colorFilter, setColorFilter] = useState<'all' | HighlightColor>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNote, setEditingNote] = useState('');
  const [editingColor, setEditingColor] = useState<HighlightColor>('amber');

  const items = useMemo(() => {
    const list: Array<{
      sentenceId: string;
      lineNumber: string;
      highlightId: string;
      text: string;
      color: HighlightColor;
      note: string;
    }> = [];

    sentences.forEach((s, idx) => {
      const lineNumber = String(idx + 1).padStart(2, '0');
      s.highlights.forEach((h) => {
        list.push({
          sentenceId: s.id,
          lineNumber,
          highlightId: h.id,
          text: h.text,
          color: h.color,
          note: h.note,
        });
      });
    });
    return list;
  }, [sentences]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (colorFilter !== 'all' && item.color !== colorFilter) return false;
      if (!q) return true;
      return item.text.toLowerCase().includes(q) || item.note.toLowerCase().includes(q);
    });
  }, [items, colorFilter, searchQuery]);

  if (items.length === 0) {
    return (
      <div className="p-6 text-center space-y-2.5">
        <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-100 text-slate-500">
          <Highlighter className="w-4 h-4" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-slate-800">暂无文内划线批注</p>
        <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
          在左侧英文句子中用鼠标拖拽选中任意词汇或从句，即可使用四种颜色划线并记录语法或翻译批注。
        </p>
      </div>
    );
  }

  return (
    <div className="p-5 space-y-3">
      {/* Search & Category Filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="筛选文内批注"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索划线原文或批注笔记..."
            className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex items-center flex-wrap gap-3 text-[11px] text-slate-500">
          <button
            type="button"
            onClick={() => setColorFilter('all')}
            className={`py-0.5 tabular-nums cursor-pointer ${
              colorFilter === 'all'
                ? 'text-blue-700 font-semibold underline underline-offset-4'
                : 'hover:text-slate-800'
            }`}
          >
            全部 ({items.length})
          </button>
          {(['amber', 'sky', 'emerald', 'rose'] as HighlightColor[]).map((c) => {
            const count = items.filter((i) => i.color === c).length;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setColorFilter(c)}
                className={`inline-flex items-center gap-1 py-0.5 tabular-nums cursor-pointer ${
                  colorFilter === c
                    ? 'text-blue-700 font-semibold underline underline-offset-4'
                    : 'hover:text-slate-800'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${COLOR_DOT_MAP[c]}`} aria-hidden="true" />
                <span>{HIGHLIGHT_LABELS[c]}</span>
                {count > 0 && <span>({count})</span>}
              </button>
            );
          })}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500">
          没有匹配的批注记录
        </div>
      ) : (
        <div className="divide-y divide-slate-100 max-h-[450px] overflow-y-auto pr-1">
          {filteredItems.map((item) => {
            const isEditing = editingId === item.highlightId;
            return (
              <div key={item.highlightId} className="py-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium text-slate-600 tabular-nums">
                      第 {item.lineNumber} 句
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1.5 text-slate-600">
                      <span
                        className={`inline-block w-2 h-2 rounded-full ${COLOR_DOT_MAP[item.color]}`}
                        aria-hidden="true"
                      />
                      <span>{HIGHLIGHT_LABELS[item.color]}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onJumpToSentence(item.sentenceId)}
                      className="inline-flex items-center gap-0.5 text-blue-700 hover:underline cursor-pointer mr-1"
                    >
                      <span>定位</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`编辑批注 ${item.text}`}
                      onClick={() => {
                        setEditingId(item.highlightId);
                        setEditingNote(item.note);
                        setEditingColor(item.color);
                      }}
                      className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`删除批注 ${item.text}`}
                      onClick={() => onDeleteHighlight(item.sentenceId, item.highlightId)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="font-serif-en text-sm font-medium text-slate-900">
                  “{item.text}”
                </div>

                {isEditing ? (
                  <div className="pt-1 space-y-2">
                    <div className="flex items-center gap-1.5">
                      {(['amber', 'sky', 'emerald', 'rose'] as HighlightColor[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={`选择${HIGHLIGHT_LABELS[c]}`}
                          onClick={() => setEditingColor(c)}
                          className={`w-4 h-4 rounded-full ${COLOR_DOT_MAP[c]} cursor-pointer ${
                            editingColor === c ? 'ring-2 ring-offset-1 ring-slate-800' : 'opacity-65'
                          }`}
                        />
                      ))}
                    </div>
                    <input
                      type="text"
                      autoFocus
                      value={editingNote}
                      onChange={(e) => setEditingNote(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          onUpdateHighlight(item.sentenceId, item.highlightId, editingNote.trim(), editingColor);
                          setEditingId(null);
                        }
                        if (e.key === 'Escape') {
                          setEditingId(null);
                        }
                      }}
                      className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateHighlight(item.sentenceId, item.highlightId, editingNote.trim(), editingColor);
                          setEditingId(null);
                        }}
                        className="px-3 py-1 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded cursor-pointer"
                      >
                        保存
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.note || '（仅划线标记，可点击编辑补充批注）'}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
