import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FileDto, Locale } from '@messenger/shared';
import { Avatar, errorMessage, Modal } from '@/components/ui';
import { api, uploadFile } from '@/lib/api';
import { authClient } from '@/lib/auth';
import { setLocale, SUPPORTED } from '@/lib/i18n';
import { enableNotifications, notificationsSupported } from '@/lib/push';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';

type Theme = 'system' | 'light' | 'dark';

function applyTheme(theme: Theme) {
  if (theme === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', theme);
  try {
    localStorage.setItem('messenger.theme', theme);
  } catch {
    /* ignore */
  }
}

export function initTheme() {
  try {
    const t = localStorage.getItem('messenger.theme') as Theme | null;
    if (t) applyTheme(t);
  } catch {
    /* ignore */
  }
}

export function ProfileModal({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const me = useSession((s) => s.me)!;
  const load = useSession((s) => s.load);
  const [name, setName] = useState(me.user.name);
  const [bio, setBio] = useState(me.active?.profile.bio ?? '');
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('messenger.theme') as Theme) ?? 'system');
  const [perm, setPerm] = useState(notificationsSupported() ? Notification.permission : 'unsupported');

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/me/profile', { method: 'PATCH', body: { name: name.trim(), bio } });
      await load();
      toast(t('profile.saved'), 'success');
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    } finally {
      setBusy(false);
    }
  };

  const changeAvatar = async (file: File) => {
    try {
      const dto = await uploadFile<FileDto>(file, file.name, 'avatar');
      await api('/me/avatar', { method: 'PUT', body: { fileId: dto.fileId } });
      await load();
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  const changeLocale = (code: Locale) => {
    setLocale(code);
    void authClient.updateUser({ locale: code }).catch(() => undefined);
  };

  return (
    <Modal title={t('nav.profile')} onClose={onClose}>
      <form onSubmit={save}>
        <div className="row" style={{ marginBottom: 16 }}>
          <label style={{ cursor: 'pointer' }} title={t('profile.changePhoto')}>
            <Avatar name={me.user.name} src={me.user.image} seed={me.user.id} size={72} />
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => e.target.files?.[0] && void changeAvatar(e.target.files[0])} />
          </label>
          <div>
            <div style={{ fontWeight: 700 }}>{me.user.email}</div>
            {me.active?.profile.handle && <div className="muted">@{me.active.profile.handle}</div>}
            {me.user.image && (
              <button type="button" className="btn sm ghost" onClick={() => void api('/me/avatar', { method: 'DELETE' }).then(load)}>
                {t('profile.removePhoto')}
              </button>
            )}
          </div>
        </div>
        <div className="field">
          <label htmlFor="pname">{t('profile.name')}</label>
          <input id="pname" className="input" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pbio">{t('profile.bio')}</label>
          <textarea id="pbio" className="textarea" rows={3} maxLength={280} value={bio} onChange={(e) => setBio(e.target.value)} />
          <span className="hint">{bio.length}/280</span>
        </div>
        <div className="modal-actions" style={{ marginTop: 0 }}>
          <button className="btn" disabled={busy}>{t('common.save')}</button>
        </div>
      </form>

      <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '16px 0' }} />

      <div className="field">
        <label>{t('profile.language')}</label>
        <select className="select" value={i18n.language} onChange={(e) => changeLocale(e.target.value as Locale)}>
          {SUPPORTED.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>{t('profile.theme')}</label>
        <select className="select" value={theme} onChange={(e) => { setTheme(e.target.value as Theme); applyTheme(e.target.value as Theme); }}>
          <option value="system">{t('profile.themeSystem')}</option>
          <option value="light">{t('profile.themeLight')}</option>
          <option value="dark">{t('profile.themeDark')}</option>
        </select>
      </div>
      <div className="field">
        <label>{t('profile.notifications')}</label>
        {perm === 'granted' ? (
          <span className="pill ok">{t('profile.notificationsOn')}</span>
        ) : perm === 'unsupported' ? (
          <span className="muted">{t('profile.notificationsUnsupported')}</span>
        ) : perm === 'denied' ? (
          <span className="muted">{t('profile.notificationsDenied')}</span>
        ) : (
          <button type="button" className="btn secondary" onClick={() => void enableNotifications().then((p) => setPerm(p))}>
            {t('profile.enableNotifications')}
          </button>
        )}
      </div>
    </Modal>
  );
}
