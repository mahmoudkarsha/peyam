import { BellIcon, CameraIcon, MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FileDto, Locale } from '@messenger/shared';
import { AppDialog } from '@/components/app/dialogs';
import { UserAvatar } from '@/components/app/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { api, uploadFile } from '@/lib/api';
import { authClient } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { setLocale, SUPPORTED } from '@/lib/i18n';
import { enableNotifications, notificationsSupported } from '@/lib/push';
import { useTheme, type ThemePref } from '@/lib/theme';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';

export function ProfileModal({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const me = useSession((s) => s.me)!;
  const load = useSession((s) => s.load);
  const theme = useTheme((s) => s.pref);
  const setTheme = useTheme((s) => s.setPref);
  const [name, setName] = useState(me.user.name);
  const [bio, setBio] = useState(me.active?.profile.bio ?? '');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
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
    setUploading(true);
    try {
      const dto = await uploadFile<FileDto>(file, file.name, 'avatar');
      await api('/me/avatar', { method: 'PUT', body: { fileId: dto.fileId } });
      await load();
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    } finally {
      setUploading(false);
    }
  };

  const changeLocale = (code: Locale) => {
    setLocale(code);
    void authClient.updateUser({ locale: code }).catch(() => undefined);
  };

  return (
    <AppDialog title={t('nav.profile')} onClose={onClose}>
      <form onSubmit={save} data-testid="profile-form">
        <div className="mb-5 flex items-center gap-4">
          <label className="group relative cursor-pointer rounded-full" title={t('profile.changePhoto')}>
            <UserAvatar name={me.user.name} src={me.user.image} seed={me.user.id} size={72} />
            <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              {uploading ? <Spinner className="size-5" /> : <CameraIcon className="size-5" />}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="sr-only"
              aria-label={t('profile.changePhoto')}
              onChange={(e) => e.target.files?.[0] && void changeAvatar(e.target.files[0])}
            />
          </label>
          <div className="min-w-0">
            <div className="truncate font-semibold">{me.user.email}</div>
            {me.active?.profile.handle && <div className="text-sm text-muted-foreground"><bdi>@{me.active.profile.handle}</bdi></div>}
            {me.user.image && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto px-0 text-muted-foreground"
                onClick={() => void api('/me/avatar', { method: 'DELETE' }).then(load)}
              >
                {t('profile.removePhoto')}
              </Button>
            )}
          </div>
        </div>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="pname">{t('profile.name')}</FieldLabel>
            <Input id="pname" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="pbio">{t('profile.bio')}</FieldLabel>
            <Textarea id="pbio" rows={3} maxLength={280} value={bio} onChange={(e) => setBio(e.target.value)} className="resize-none" />
            <FieldDescription className="text-end tabular-nums">{bio.length}/280</FieldDescription>
          </Field>
        </FieldGroup>
        <div className="mt-4 flex justify-end">
          <Button type="submit" disabled={busy}>
            {busy && <Spinner />}
            {t('common.save')}
          </Button>
        </div>
      </form>

      <FieldSeparator className="my-2" />

      <FieldGroup>
        <Field orientation="horizontal">
          <FieldLabel>{t('profile.language')}</FieldLabel>
          <Select value={i18n.language} onValueChange={(v) => changeLocale(v as Locale)}>
            <SelectTrigger className="w-40" data-testid="language-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SUPPORTED.map((l) => (
                <SelectItem key={l.code} value={l.code}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field orientation="horizontal">
          <FieldLabel>{t('profile.theme')}</FieldLabel>
          <ToggleGroup
            type="single"
            variant="outline"
            value={theme}
            onValueChange={(v) => v && setTheme(v as ThemePref)}
            aria-label={t('profile.theme')}
          >
            <ToggleGroupItem value="system" aria-label={t('profile.themeSystem')} title={t('profile.themeSystem')}>
              <MonitorIcon />
            </ToggleGroupItem>
            <ToggleGroupItem value="light" aria-label={t('profile.themeLight')} title={t('profile.themeLight')}>
              <SunIcon />
            </ToggleGroupItem>
            <ToggleGroupItem value="dark" aria-label={t('profile.themeDark')} title={t('profile.themeDark')}>
              <MoonIcon />
            </ToggleGroupItem>
          </ToggleGroup>
        </Field>
        <Field orientation="horizontal">
          <FieldLabel>{t('profile.notifications')}</FieldLabel>
          {perm === 'granted' ? (
            <Badge variant="secondary" className="text-success">
              {t('profile.notificationsOn')}
            </Badge>
          ) : perm === 'unsupported' ? (
            <span className="text-sm text-muted-foreground">{t('profile.notificationsUnsupported')}</span>
          ) : perm === 'denied' ? (
            <span className="text-sm text-muted-foreground">{t('profile.notificationsDenied')}</span>
          ) : (
            <Button type="button" variant="outline" size="sm" onClick={() => void enableNotifications().then((p) => setPerm(p))}>
              <BellIcon /> {t('profile.enableNotifications')}
            </Button>
          )}
        </Field>
      </FieldGroup>
    </AppDialog>
  );
}
