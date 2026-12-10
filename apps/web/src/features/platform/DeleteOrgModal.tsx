import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { OrgSummary } from '@messenger/shared';
import { AppDialog } from '@/components/app/dialogs';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/stores/toasts';
import { FormError } from '../admin/shared';
import { platformKeys } from './api';

export function DeleteOrgModal({
  org,
  onClose,
  onDeleted,
}: {
  org: OrgSummary;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/platform/orgs/${encodeURIComponent(org.id)}`, { method: 'DELETE' });
      qc.removeQueries({ queryKey: platformKeys.org(org.id) });
      void qc.invalidateQueries({ queryKey: platformKeys.orgs });
      void qc.invalidateQueries({ queryKey: platformKeys.stats });
      toast(t('platform.org.deleted', { name: org.name }), 'success');
      onClose();
      onDeleted();
    } catch (err) {
      setError(errorMessage(err, t));
      setBusy(false);
    }
  };

  return (
    <AppDialog title={t('platform.org.deleteTitle', { name: org.name })} description={t('platform.org.deleteBody')} onClose={onClose}>
      <Field>
        <FieldLabel htmlFor="delete-org-slug" className="block font-normal">
          <Trans
            i18nKey="platform.org.deleteTypeSlug"
            values={{ slug: org.slug }}
            components={{ code: <code dir="ltr" className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs" /> }}
          />
        </FieldLabel>
        <Input id="delete-org-slug" dir="ltr" autoComplete="off" value={typed} autoFocus onChange={(e) => setTyped(e.target.value)} />
      </Field>
      {error && <FormError>{error}</FormError>}
      <DialogFooter className="mt-2">
        <Button variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button variant="destructive" disabled={busy || typed.trim() !== org.slug} onClick={() => void remove()} data-testid="confirm-delete-org">
          {busy && <Spinner />}
          {t('platform.org.deleteConfirm')}
        </Button>
      </DialogFooter>
    </AppDialog>
  );
}
