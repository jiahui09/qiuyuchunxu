import { BookOpenCheck, Download, FileUp } from 'lucide-react';
import type { ArticleProgress } from '../utils/textParser';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderBarProps {
  articleTitle: string;
  progress: ArticleProgress;
  vocabCount: number;
  lastSavedText: string;
  quotaWarning?: boolean;
  onOpenImport: () => void;
  onExportMarkdown: () => void;
}

export function HeaderBar({
  articleTitle,
  progress,
  vocabCount,
  lastSavedText,
  quotaWarning,
  onOpenImport,
  onExportMarkdown,
}: HeaderBarProps) {
  const isOnline = useOnlineStatus();

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <BookOpenCheck className="w-5 h-5 text-blue-700" aria-hidden="true" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            逐行精译
          </span>
        </div>

        {/* Zone 2: Clean Unboxed Study Context & Action Links */}
        <div className="hidden md:flex items-center gap-5 min-w-0 text-xs text-slate-500">
          <span className="font-medium text-slate-700 truncate max-w-[200px]" title={articleTitle}>
            {articleTitle}
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="tabular-nums whitespace-nowrap shrink-0">
            已译 {progress.translated}/{progress.total} 句 ({progress.percentage}%)
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="tabular-nums whitespace-nowrap shrink-0">
            生词 {vocabCount}
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span
            className={`whitespace-nowrap shrink-0 tabular-nums ${
              quotaWarning ? 'text-amber-700 font-medium' : 'text-slate-500'
            }`}
          >
            {quotaWarning
              ? '已存至 IndexedDB（建议导出备份）'
              : isOnline
                ? lastSavedText
                : `离线 · ${lastSavedText}`}
          </span>
          <button
            type="button"
            onClick={onExportMarkdown}
            className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>导出笔记</span>
          </button>
          <PWAInstallButton />
        </div>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="md:hidden">
            <PWAInstallButton />
          </div>
          <button
            type="button"
            onClick={onExportMarkdown}
            aria-label="导出双语学习笔记"
            className="md:hidden inline-flex items-center justify-center p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>导入文本</span>
          </button>
        </div>
      </div>
    </header>
  );
}
