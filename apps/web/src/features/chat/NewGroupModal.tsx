import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { ConversationDto } from '@messenger/shared';
import { AppDialog } from '@/components/app/dialogs';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useChat } from '@/stores/chat';
import { MemberPicker } from './MemberPicker';

export function NewGroupModal({ type, onClose }: { type: 'group' | 'channel'; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const upsert = useChat((s) => s.upsertConversation);
  const [name, setName] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const conv = await api<ConversationDto>('/conversations/groups', {
        method: 'POST',
        body: { type, name: name.trim(), memberIds },
      });
      upsert(conv);
      onClose();
      navigate(`/c/${conv.id}`);
    } catch (err) {
      setError(errorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppDialog title={type === 'channel' ? t('chat.newChannel') : t('chat.newGroup')} onClose={onClose}>
      <form onSubmit={submit}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="gname">{t('groups.name')}</FieldLabel>
            <Input id="gname" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            {type === 'channel' && <FieldDescription>{t('groups.channelHint')}</FieldDescription>}
          </Field>
          <Field>
            <FieldLabel>{t('groups.members')}</FieldLabel>
            <MemberPicker selected={memberIds} onChange={setMemberIds} />
          </Field>
          {error && <FieldError>{error}</FieldError>}
        </FieldGroup>
        <DialogFooter className="mt-6">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={busy || !name.trim()}>
            {busy && <Spinner />}
            {t('common.create')}
          </Button>
        </DialogFooter>
      </form>
    </AppDialog>
  );
}
