import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, CURRENCIES, parseISO, type Subscription } from '@subbook/core';
import {
  markDuplicates,
  parseCsv,
  parseJson,
  parseReceipt,
  type ImportCandidate,
  type ImportResult,
  type ImportSource
} from '@subbook/importers';
import { categoryName, getLocale, t } from '@subbook/i18n';
import { CloseIcon, UploadIcon } from './icons';

interface Props {
  subscriptions: Subscription[];
  onImport: (candidates: ImportCandidate[]) => void;
  onClose: () => void;
}

type Mode = 'receipt' | 'file';

const SAMPLE_RECEIPT = `Your receipt from Netflix
Receipt date: December 5, 2026
Total: $15.49
Billing period: monthly`;

const SAMPLE_CSV_EN = `name,price,currency,cycle,nextDate,category,notes
Netflix,68,CNY,monthly,2026-12-10,video,Standard plan
"ChatGPT, Plus",$20,USD,monthly,2026/12/15,software,
Spotify,15,CNY,monthly,2026-12-20,music,Student plan
iCloud+,21,CNY,yearly,2027-01-01,cloud,200GB
`;

const SAMPLE_CSV = `名称,价格,币种,周期,下次续费日,分类,备注
Netflix,68,CNY,每月,2026-12-10,影音,标准套餐
"ChatGPT, Plus",$20,USD,monthly,2026/12/15,软件,
Spotify,15,CNY,每月,2026-12-20,音乐,学生套餐
iCloud+,21,CNY,每年,2027-01-01,云服务,200GB
`;

function downloadSampleCsv() {
  const blob = new Blob([getLocale() === 'en' ? SAMPLE_CSV_EN : SAMPLE_CSV], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'subscriptions.sample.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 800);
}

function decodeFile(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    try {
      return new TextDecoder('gb18030').decode(buffer);
    } catch {
      return new TextDecoder().decode(buffer);
    }
  }
}

export default function ImportDialog({ subscriptions, onImport, onClose }: Props) {
  const [mode, setMode] = useState<Mode>('receipt');
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [candidates, setCandidates] = useState<ImportCandidate[] | null>(null);
  const [selected, setSelected] = useState<boolean[]>([]);
  const [source, setSource] = useState<ImportSource>('receipt');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const accept = (result: ImportResult) => {
    const marked = markDuplicates(result.candidates, subscriptions);
    setCandidates(marked);
    setSelected(marked.map((candidate) => !candidate.duplicate));
    setWarnings(result.warnings);
    setSource(result.source);
    setError('');
  };

  const parsePasted = () => {
    setError('');
    try {
      accept(parseReceipt(text));
    } catch (parseError) {
      setError(parseError instanceof Error ? t(parseError.message) : t('解析失败'));
    }
  };

  const parseUpload = async (file: File) => {
    setError('');
    const buffer = await file.arrayBuffer();
    const content = decodeFile(buffer);
    const extension = file.name.split('.').pop()?.toLowerCase();
    try {
      if (extension === 'json') {
        accept(parseJson(content));
      } else if (extension === 'csv') {
        accept(parseCsv(content));
      } else {
        try {
          accept(parseJson(content));
        } catch {
          accept(parseCsv(content));
        }
      }
      setFileName(file.name);
    } catch (parseError) {
      setError(parseError instanceof Error ? t(parseError.message) : t('文件解析失败'));
    }
  };

  const update = (index: number, patch: Partial<ImportCandidate>) => {
    setCandidates((current) =>
      current
        ? current.map((candidate, position) => (position === index ? { ...candidate, ...patch } : candidate))
        : current
    );
  };

  const toggle = (index: number) => {
    setSelected((current) => current.map((value, position) => (position === index ? !value : value)));
  };

  const importSelected = () => {
    if (!candidates) return;
    const chosen = candidates.filter((_candidate, index) => selected[index]);
    if (!chosen.length) {
      setError(t('至少勾选一条订阅'));
      return;
    }
    const invalid = chosen.find(
      (candidate) => !candidate.name.trim() || !(candidate.price > 0) || !parseISO(candidate.nextDate)
    );
    if (invalid) {
      setError(t('「{name}」缺少名称、价格或日期，请先改一下', { name: invalid.name || t('未命名') }));
      return;
    }
    onImport(chosen);
  };

  const sourceLabel =
    source === 'receipt' ? t('粘贴收据') : source === 'json' ? t('JSON 备份') : t('CSV 表格');

  return (
    <div
      className="overlay"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="import-title">
        <header className="modal-head">
          <div>
            <h2 id="import-title">{candidates ? t('确认导入内容') : t('导入订阅')}</h2>
            <p>
              {candidates
                ? t('{source} · 解析出 {count} 条，勾选后批量添加', {
                    source: sourceLabel,
                    count: candidates.length
                  })
                : t('数据只在浏览器本地解析，不会上传')}
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label={t('关闭')}>
            <CloseIcon />
          </button>
        </header>

        {!candidates && (
          <>
            <div className="tabs">
              <button
                type="button"
                className={mode === 'receipt' ? 'active' : ''}
                onClick={() => setMode('receipt')}
              >
                {t('粘贴收据 / 邮件')}
              </button>
              <button
                type="button"
                className={mode === 'file' ? 'active' : ''}
                onClick={() => setMode('file')}
              >
                {t('上传 CSV / JSON')}
              </button>
            </div>

            {mode === 'receipt' ? (
              <div className="import-body">
                <label className="field">
                  <span>{t('把收据邮件或账单文字粘贴到这里')}</span>
                  <textarea
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    rows={7}
                    placeholder={t('例如：\nYour receipt from Netflix\nTotal: $15.49\nDecember 5, 2026')}
                  />
                </label>
                <button type="button" className="link-button" onClick={() => setText(SAMPLE_RECEIPT)}>
                  {t('填入示例收据')}
                </button>
              </div>
            ) : (
              <div className="import-body">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  hidden
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void parseUpload(file);
                  }}
                />
                <button type="button" className="dropzone" onClick={() => fileRef.current?.click()}>
                  <UploadIcon />
                  <strong>{t('选择 CSV 或 JSON 文件')}</strong>
                  <span>{t('支持 UTF-8、Excel 导出的 CSV；不会上传到服务器')}</span>
                </button>
                {fileName && <p className="muted">{t('已读取：{file}', { file: fileName })}</p>}
                <div className="file-hint-row">
                  <p className="hint">
                    {t('模板在仓库的')} <code>samples/subscriptions.sample.csv</code>
                    {t('；也可以先导出当前 CSV 再修改。')}
                  </p>
                  <button type="button" className="link-button" onClick={downloadSampleCsv}>
                    {t('下载示例 CSV')}
                  </button>
                </div>
              </div>
            )}

            {error && <p className="form-error">{error}</p>}
            {warnings.length > 0 && (
              <ul className="warning-list">
                {warnings.slice(0, 4).map((warning) => (
                  <li key={warning}>{t(warning)}</li>
                ))}
              </ul>
            )}

            <footer className="modal-foot">
              <button type="button" className="button ghost" onClick={onClose}>
                {t('取消')}
              </button>
              {mode === 'receipt' && (
                <button
                  type="button"
                  className="button primary"
                  onClick={parsePasted}
                  disabled={!text.trim()}
                >
                  {t('解析并预览')}
                </button>
              )}
            </footer>
          </>
        )}

        {candidates && (
          <>
            {warnings.length > 0 && (
              <ul className="warning-list">
                {warnings.slice(0, 4).map((warning) => (
                  <li key={warning}>{t(warning)}</li>
                ))}
              </ul>
            )}

            <div className="preview-toolbar">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={selected.every(Boolean)}
                  onChange={(event) => setSelected(candidates.map(() => event.target.checked))}
                />
                {t('全选')}
              </label>
              <span className="muted">
                {t('已选 {selected} / {total}', {
                  selected: selected.filter(Boolean).length,
                  total: candidates.length
                })}
              </span>
            </div>

            <div className="preview-table">
              <div className="preview-row preview-head">
                <span />
                <span>{t('名称')}</span>
                <span>{t('价格')}</span>
                <span>{t('币种')}</span>
                <span>{t('下次续费')}</span>
                <span>{t('分类')}</span>
                <span>{t('置信度')}</span>
              </div>
              {candidates.map((candidate, index) => (
                <div
                  className={`preview-row ${candidate.duplicate ? 'is-duplicate' : ''}`}
                  key={`${candidate.name}-${index}`}
                >
                  <span>
                    <input
                      type="checkbox"
                      checked={Boolean(selected[index])}
                      onChange={() => toggle(index)}
                      aria-label={t('选择 {name}', { name: candidate.name })}
                    />
                  </span>
                  <span>
                    <input
                      value={candidate.name}
                      onChange={(event) => update(index, { name: event.target.value })}
                    />
                    {candidate.duplicate && (
                      <em className="duplicate-note">
                        {t('可能重复：{reason}', { reason: t(candidate.duplicateReason ?? '') })}
                      </em>
                    )}
                    {candidate.warnings.length > 0 && (
                      <em className="row-warning">{t(candidate.warnings[0]!)}</em>
                    )}
                  </span>
                  <span>
                    <input
                      value={candidate.price}
                      inputMode="decimal"
                      onChange={(event) => update(index, { price: Number(event.target.value) || 0 })}
                    />
                  </span>
                  <span>
                    <select
                      value={candidate.currency}
                      onChange={(event) => update(index, { currency: event.target.value })}
                    >
                      {CURRENCIES.map((currency) => (
                        <option value={currency.code} key={currency.code}>
                          {currency.code}
                        </option>
                      ))}
                    </select>
                  </span>
                  <span>
                    <input
                      type="date"
                      value={candidate.nextDate}
                      onChange={(event) => update(index, { nextDate: event.target.value })}
                    />
                  </span>
                  <span>
                    <select
                      value={candidate.category}
                      onChange={(event) =>
                        update(index, { category: event.target.value as ImportCandidate['category'] })
                      }
                    >
                      {CATEGORIES.map((category) => (
                        <option value={category.id} key={category.id}>
                          {categoryName(category.id)}
                        </option>
                      ))}
                    </select>
                  </span>
                  <span className="confidence">{Math.round(candidate.confidence * 100)}%</span>
                </div>
              ))}
            </div>

            {error && <p className="form-error">{error}</p>}

            <footer className="modal-foot">
              <button type="button" className="button ghost" onClick={() => setCandidates(null)}>
                {t('返回')}
              </button>
              <button type="button" className="button primary" onClick={importSelected}>
                {t('导入选中的 {count} 条', { count: selected.filter(Boolean).length })}
              </button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
