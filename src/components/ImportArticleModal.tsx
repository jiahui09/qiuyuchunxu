import { useEffect, useState, useRef, type ChangeEvent, type FormEvent } from 'react';
import { BookOpenCheck, DatabaseBackup, FileText, Trash2, Upload, X } from 'lucide-react';
import { parseArticleText } from '../utils/textParser';
import { parseStudyBackupPayload, type StudyBackupPayload } from '../utils/storageCore';
import { clearDictCache, getDictCacheCount, putCachedDictBatch } from '../utils/storage';
import { parseDictionaryFileContent } from '../services/offlineDictImport';
import { CORE_DICT_SIZE } from '../services/coreDictionary';
import { clearMemoryDictCache } from '../services/dictionary';

export type ImportModalTab = 'article' | 'backup' | 'dictionary';

interface ImportArticleModalProps {
  isOpen: boolean;
  initialTab?: ImportModalTab;
  onClose: () => void;
  onImport: (title: string, rawText: string) => void;
  onRestoreBackup: (payload: StudyBackupPayload, mode: 'merge' | 'replace') => void;
}

export function ImportArticleModal({
  isOpen,
  initialTab = 'article',
  onClose,
  onImport,
  onRestoreBackup,
}: ImportArticleModalProps) {
  const [modalTab, setModalTab] = useState<ImportModalTab>(initialTab);
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');

  // Backup restore state
  const [backupPreview, setBackupPreview] = useState<StudyBackupPayload | null>(null);
  const [backupFileName, setBackupFileName] = useState('');
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [backupError, setBackupError] = useState('');

  // Offline dictionary import state
  const [dictCacheCount, setDictCacheCount] = useState<number>(0);
  const [dictImporting, setDictImporting] = useState<boolean>(false);
  const [dictProgress, setDictProgress] = useState<{ written: number; total: number } | null>(null);
  const [dictStatusMsg, setDictStatusMsg] = useState<string>('');
  const [dictError, setDictError] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const dictInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setModalTab(initialTab);
      void getDictCacheCount().then(setDictCacheCount);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !dictImporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, dictImporting, onClose]);

  if (!isOpen) return null;

  const previewCount = rawText.trim() ? parseArticleText(rawText).length : 0;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const content = await file.text();
      setRawText(content);
      setFileName(file.name);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.(txt|md|text)$/i, ''));
      }
      setError('');
    } catch {
      setError('无法读取该文件，请确认文件为纯文本（.txt / .md）格式。');
    }
  };

  const handleBackupFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      const res = parseStudyBackupPayload(content);
      if (!res.ok) {
        setBackupPreview(null);
        setBackupError(res.error);
        return;
      }
      setBackupPreview(res.data);
      setBackupFileName(file.name);
      setBackupError('');
    } catch {
      setBackupError('读取备份文件失败，请确认文件为 .json 格式。');
    }
  };

  const handleDictFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setDictImporting(true);
    setDictError('');
    setDictStatusMsg(`正在解析 ${file.name}...`);
    setDictProgress(null);

    try {
      const content = await file.text();
      const parsed = parseDictionaryFileContent(content, file.name);
      if (parsed.length === 0) {
        setDictError('未能识别到有效词条。支持 ECDICT CSV、word/meaning 双列 CSV/TSV 或 JSON 词典。');
        setDictStatusMsg('');
        return;
      }

      setDictStatusMsg(`解析成功（${parsed.length.toLocaleString()} 词），正在写入本地数据库...`);
      const written = await putCachedDictBatch(parsed, (done, total) => {
        setDictProgress({ written: done, total });
      });

      clearMemoryDictCache();
      const totalCached = await getDictCacheCount();
      setDictCacheCount(totalCached);
      setDictStatusMsg(`已导入 ${written.toLocaleString()} 个词条至本地离线词库。`);
    } catch (err) {
      setDictError(err instanceof Error ? err.message : '导入词典失败，请检查文件编码是否为 UTF-8。');
      setDictStatusMsg('');
    } finally {
      setDictImporting(false);
      if (dictInputRef.current) {
        dictInputRef.current.value = '';
      }
    }
  };

  const handleClearDictCache = async () => {
    await clearDictCache();
    clearMemoryDictCache();
    setDictCacheCount(0);
    setDictProgress(null);
    setDictStatusMsg('已清空本地缓存与扩展词条（内置核心词汇与生词本不受影响）。');
    setDictError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedText = rawText.trim();
    if (!trimmedText) {
      setError('请先粘贴英文文章内容或上传文本文件。');
      return;
    }
    const parsed = parseArticleText(trimmedText);
    if (parsed.length === 0) {
      setError('未能识别到有效句子，请检查输入文本。');
      return;
    }

    const finalTitle =
      title.trim() || parsed[0].english.slice(0, 42) + (parsed[0].english.length > 42 ? '...' : '');
    onImport(finalTitle, trimmedText);
    setTitle('');
    setRawText('');
    setFileName('');
    setError('');
    onClose();
  };

  const handleConfirmRestore = () => {
    if (!backupPreview) {
      setBackupError('请先选择一个有效的学习备份 JSON 文件。');
      return;
    }
    onRestoreBackup(backupPreview, restoreMode);
    setBackupPreview(null);
    setBackupFileName('');
    setBackupError('');
    onClose();
  };

  const modalHeading =
    modalTab === 'article'
      ? '导入英文文章'
      : modalTab === 'backup'
        ? '恢复学习备份'
        : '离线词典库管理';

  return (
    <div
      onClick={() => {
        if (!dictImporting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 id="import-modal-title" className="text-base font-semibold text-slate-900">
              {modalHeading}
            </h2>
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setModalTab('article')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  modalTab === 'article'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                导入文章
              </button>
              <button
                type="button"
                onClick={() => setModalTab('backup')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  modalTab === 'backup'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                恢复备份
              </button>
              <button
                type="button"
                onClick={() => setModalTab('dictionary')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  modalTab === 'dictionary'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                离线词库
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={dictImporting}
            onClick={onClose}
            aria-label="关闭导入窗口"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {modalTab === 'article' && (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <div>
              <label htmlFor="article-title-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                文章标题（可选）
              </label>
              <input
                id="article-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：The Economist - AI and Education"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <label htmlFor="article-body-input" className="block text-xs font-medium text-slate-700">
                  英文正文内容
                </label>
                <div className="flex items-center gap-3">
                  {fileName && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="truncate max-w-[140px]">{fileName}</span>
                    </span>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.md,.text,text/plain,text/markdown"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>上传 .txt / .md 文件</span>
                  </button>
                </div>
              </div>

              <textarea
                id="article-body-input"
                rows={9}
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  if (error) setError('');
                }}
                placeholder="粘贴需要逐行翻译的英文文章，系统将自动按句拆分为可逐行编辑的学习行..."
                className="w-full px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 bg-white border border-slate-300 rounded-lg font-serif-en focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 resize-y"
              />

              <div className="mt-2 flex items-center justify-between text-xs gap-3">
                {error ? (
                  <span role="alert" className="text-rose-600 font-medium">
                    {error}
                  </span>
                ) : (
                  <span className="text-slate-500">
                    自动保留段落结构，也支持直接将 .txt / .md 文件拖入主窗口。
                  </span>
                )}
                <span className="text-slate-600 tabular-nums whitespace-nowrap shrink-0">
                  预计拆分为 {previewCount} 句
                </span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
              >
                开始逐行精译
              </button>
            </div>
          </form>
        )}

        {modalTab === 'backup' && (
          <div className="p-6 space-y-5">
            <div className="p-5 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 text-center space-y-3">
              <DatabaseBackup className="w-7 h-7 text-blue-700 mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-800">
                  选择之前导出的学习备份文件（.json）
                </p>
                <p className="text-xs text-slate-500">
                  包含全部文章译文、文内划线批注以及生词回顾记录。
                </p>
              </div>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleBackupFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{backupFileName ? `已选：${backupFileName}` : '选择 .json 备份文件'}</span>
              </button>
            </div>

            {backupError && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {backupError}
              </p>
            )}

            {backupPreview && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs text-slate-700 tabular-nums">
                  检测到 <span className="font-semibold">{backupPreview.articles.length}</span> 篇文章、
                  <span className="font-semibold">{backupPreview.vocab.length}</span> 条生词笔记
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-700 flex-wrap">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="restore-mode"
                      checked={restoreMode === 'merge'}
                      onChange={() => setRestoreMode('merge')}
                    />
                    <span>合并导入（保留当前数据并去重追加）</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="restore-mode"
                      checked={restoreMode === 'replace'}
                      onChange={() => setRestoreMode('replace')}
                    />
                    <span>覆盖恢复（替换当前全部数据）</span>
                  </label>
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
              >
                确认恢复备份
              </button>
            </div>
          </div>
        )}

        {modalTab === 'dictionary' && (
          <div className="p-6 space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500">内置核心高频词库</div>
                <div className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                  {CORE_DICT_SIZE} 词
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500">本地 IndexedDB 离线词条</div>
                <div className="mt-1 text-lg font-semibold text-blue-700 tabular-nums">
                  {dictCacheCount.toLocaleString()} 词
                </div>
              </div>
            </div>

            <div className="p-5 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 text-center space-y-3">
              <BookOpenCheck className="w-7 h-7 text-blue-700 mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-800">
                  导入本地离线英汉词典（.csv / .tsv / .json）
                </p>
                <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                  原生兼容开源 ECDICT 格式（<code className="font-mono text-[11px]">ecdict.csv</code>）、双列词汇表及 JSON 词典。导入后一次写入本地，无需联网即可毫秒级查词。
                </p>
              </div>
              <input
                ref={dictInputRef}
                type="file"
                accept=".csv,.tsv,.json,text/csv,text/tab-separated-values,application/json"
                onChange={handleDictFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={dictImporting}
                onClick={() => dictInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{dictImporting ? '正在写入离线词库...' : '选择离线词典文件'}</span>
              </button>
            </div>

            {dictProgress && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                  <span>写入进度</span>
                  <span>
                    {dictProgress.written.toLocaleString()} / {dictProgress.total.toLocaleString()}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-150"
                    style={{
                      width: `${Math.round((dictProgress.written / Math.max(1, dictProgress.total)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {dictStatusMsg && (
              <p className="text-xs font-medium text-emerald-700">{dictStatusMsg}</p>
            )}

            {dictError && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {dictError}
              </p>
            )}

            <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-100">
              <button
                type="button"
                disabled={dictImporting || dictCacheCount === 0}
                onClick={handleClearDictCache}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>清空扩展词库缓存</span>
              </button>
              <button
                type="button"
                disabled={dictImporting}
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40"
              >
                完成
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
