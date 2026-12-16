import { useState, type FormEvent } from 'react';
import { formatDateTime, t } from '@subbook/i18n';
import type { CloudSync, SyncConflict } from './useCloudSync';
import { CloseIcon } from './icons';

interface Props {
  sync: CloudSync;
  subscriptionCount: number;
  onClose: () => void;
}

function statusLabel(status: CloudSync['status']): string {
  switch (status) {
    case 'local':
      return t('仅本机');
    case 'synced':
      return t('已同步');
    case 'syncing':
      return t('同步中…');
    case 'pending':
      return t('有修改待同步');
    case 'conflict':
      return t('有冲突待处理');
    case 'error':
      return t('同步异常');
  }
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export default function SyncPanel({ sync, subscriptionCount, onClose }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const action = mode === 'login' ? sync.login : sync.register;
    await action(email, password);
    setPassword('');
  };

  const openHistory = async () => {
    if (showHistory) {
      setShowHistory(false);
      return;
    }
    setShowHistory(true);
    setHistoryLoaded(false);
    await sync.loadHistory();
    setHistoryLoaded(true);
  };

  const restore = async (version: number) => {
    if (!window.confirm(t('恢复 v{version}？服务器会把它保存成一个新版本，当前版本不会丢。', { version })))
      return;
    await sync.restore(version);
  };

  return (
    <div
      className="overlay"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="modal sync-modal" role="dialog" aria-modal="true" aria-labelledby="sync-title">
        <header className="modal-head">
          <div>
            <h2 id="sync-title">{sync.session ? t('账号与同步') : t('登录 / 注册')}</h2>
            <p>
              {sync.session
                ? t('本地优先：改完点同步，云端只做备份和多设备搬运')
                : t('账号是可选功能，不登录也能一直用')}
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label={t('关闭')}>
            <CloseIcon />
          </button>
        </header>

        {sync.error && (
          <div className="sync-error">
            <span>{sync.error}</span>
            <button type="button" className="link-button" onClick={sync.clearError}>
              {t('关闭')}
            </button>
          </div>
        )}

        {!sync.session ? (
          <>
            <div className="tabs">
              <button
                type="button"
                className={mode === 'login' ? 'active' : ''}
                onClick={() => setMode('login')}
              >
                {t('登录')}
              </button>
              <button
                type="button"
                className={mode === 'register' ? 'active' : ''}
                onClick={() => setMode('register')}
              >
                {t('注册')}
              </button>
            </div>

            <form className="sync-form" onSubmit={submit}>
              <label className="field">
                <span>{t('邮箱')}</span>
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </label>
              <label className="field">
                <span>{t('密码')}</span>
                <input
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === 'register' ? t('至少 8 位') : t('你的密码')}
                  minLength={8}
                  required
                />
              </label>
              <button type="submit" className="button primary sync-submit" disabled={sync.busy}>
                {sync.busy ? t('连接中…') : mode === 'login' ? t('登录并同步') : t('注册并同步')}
              </button>
            </form>

            <div className="sync-note">
              <strong>{t('本机现在有 {count} 个订阅。', { count: subscriptionCount })}</strong>
              <span>
                {t(
                  '登录后，如果云端为空，会先用本机数据初始化；如果两边都有不同数据，会让你选择保留哪一边，不会偷偷覆盖。'
                )}
              </span>
            </div>
            <p className="sync-small">
              {t('服务端默认是')} <code>http://127.0.0.1:8787</code>
              {t('，自托管地址写在部署环境里。')}
            </p>
          </>
        ) : (
          <>
            <div className="account-row">
              <div>
                <strong>{sync.session.email}</strong>
                <span>
                  {t('{status} · v{version} · 上次 {time}', {
                    status: statusLabel(sync.status),
                    version: sync.session.version,
                    time: formatDateTime(sync.session.lastSyncedAt)
                  })}
                </span>
              </div>
              <span className={`sync-status ${sync.status}`}>{statusLabel(sync.status)}</span>
            </div>

            {sync.pending && sync.status !== 'conflict' && (
              <p className="sync-pending">{t('本机有改动还没上传，点「立即同步」。')}</p>
            )}

            <div className="sync-actions">
              <button
                type="button"
                className="button primary"
                onClick={() => void sync.syncNow()}
                disabled={sync.busy || sync.status === 'conflict'}
              >
                {sync.busy ? t('同步中…') : t('立即同步')}
              </button>
              <button type="button" className="button ghost" onClick={() => void openHistory()}>
                {showHistory ? t('收起历史') : t('历史版本')}
              </button>
              <button type="button" className="button ghost danger-button" onClick={() => void sync.logout()}>
                {t('退出登录')}
              </button>
            </div>

            {showHistory && (
              <div className="history-list">
                {!historyLoaded ? (
                  <p className="panel-empty">{t('正在读取历史…')}</p>
                ) : sync.history.length === 0 ? (
                  <p className="panel-empty">{t('还没有历史版本。每次同步成功后，上一版会存进这里。')}</p>
                ) : (
                  sync.history.map((item) => (
                    <div className="history-row" key={item.id}>
                      <span className="history-version">v{item.version}</span>
                      <span className="history-meta">
                        {formatDateTime(item.updatedAt)} · {formatSize(item.size)}
                      </span>
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => void restore(item.version)}
                        disabled={sync.busy}
                      >
                        {t('恢复')}
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            <p className="sync-small">
              {t('同步只传订阅数据；密码不会离开服务端。冲突时不会自动合并，避免悄悄覆盖你的数据。')}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

interface ConflictProps {
  conflict: SyncConflict;
  localCount: number;
  busy: boolean;
  onChoose: (choice: 'local' | 'cloud') => void;
}

export function ConflictDialog({ conflict, localCount, busy, onChoose }: ConflictProps) {
  const cloudCount = conflict.snapshot.data?.subscriptions.length ?? 0;
  return (
    <div className="overlay conflict-overlay" role="presentation">
      <div
        className="modal conflict-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="conflict-title"
      >
        <header className="modal-head">
          <div>
            <h2 id="conflict-title">{t('发现同步冲突')}</h2>
            <p>{t('云端和本机都有数据，而且内容不一样')}</p>
          </div>
        </header>
        <div className="conflict-summary">
          <div>
            <span>{t('云端')}</span>
            <strong>v{conflict.snapshot.version}</strong>
            <em>{t('{count} 个订阅', { count: cloudCount })}</em>
          </div>
          <div>
            <span>{t('本机')}</span>
            <strong>{t('{count} 个订阅', { count: localCount })}</strong>
            <em>{t('点下面二选一')}</em>
          </div>
        </div>
        <p className="conflict-help">
          {t(
            '不会自动合并。选「保留本机」会用本机覆盖云端；选「用云端」会用云端覆盖本机。不管选哪边，旧版本都还能从历史版本里找回。'
          )}
        </p>
        <footer className="modal-foot">
          <button
            type="button"
            className="button ghost dangerous-ghost"
            onClick={() => onChoose('local')}
            disabled={busy}
          >
            {t('保留本机并上传')}
          </button>
          <button type="button" className="button primary" onClick={() => onChoose('cloud')} disabled={busy}>
            {t('用云端覆盖本机')}
          </button>
        </footer>
      </div>
    </div>
  );
}
