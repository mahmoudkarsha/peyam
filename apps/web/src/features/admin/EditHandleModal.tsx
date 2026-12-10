import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppDialog } from '@/components/app/dialogs';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { type AdminMember, adminKeys } from './api';

const HANDLE_RE = /^[\p{L}\p{N}._-]{2,32}$/u;

export function EditHandleModal({ member, onClose }: { member: AdminMember; onClose: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [handle, setHandle] = useState(member.handle ?? '');
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (value: string) =>
      api(`/members/${encodeURIComponent(member.userId)}`, { method: 'PATCH', body: { handle: value } }),
    onSuccess: () => {
      toast(t('admin.members.handleSaved'), 'success');
      void qc.invalidateQueries({ queryKey: adminKeys.members });
      if (member.userId === useSession.getState().me?.user.id) void useSession.getState().load();
      onClose();
    },
    onError: (err) => setError(errorMessage(err, t)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = handle.trim().replace(/^@/, '');
    if (!HANDLE_RE.test(value)) {
      setError(t('admin.members.handleInvalid'));
      return;
    }
    setError(null);
    save.mutate(value);
  };

  return (
    <AppDialog title={t('admin.members.editHandleFor', { name: member.name })} onClose={onClose} size="sm">
      <form onSubmit={submit} className="flex flex-col gap-6">
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor="member-handle">{t('admin.members.handle')}</FieldLabel>
          <InputGroup>
            <InputGroupAddon>@</InputGroupAddon>
            <InputGroupInput
              id="member-handle"
              value={handle}
              autoFocus
              maxLength={33}
              aria-invalid={error ? true : undefined}
              onChange={(e) => setHandle(e.target.value)}
            />
          </InputGroup>
          <FieldDescription>{t('admin.members.handleHint')}</FieldDescription>
          {error && <FieldError>{error}</FieldError>}
        </Field>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending && <Spinner />}
            {t('common.save')}
          </Button>
        </DialogFooter>
      </form>
    </AppDialog>
  );
}
