import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CreateOrgBody, type OrgSummary } from '@messenger/shared';
import { AppDialog } from '@/components/app/dialogs';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/stores/toasts';
import { FormError } from '../admin/shared';
import { platformKeys, slugify } from './api';

export function CreateOrgModal({ onClose, onCreated }: { onClose: () => void; onCreated: (org: OrgSummary) => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: (body: CreateOrgBody) => api<OrgSummary>('/platform/orgs', { method: 'POST', body }),
    onSuccess: (org) => {
      toast(t('platform.orgs.created', { name: org.name, email: ownerEmail.trim() }), 'success');
      void qc.invalidateQueries({ queryKey: platformKeys.orgs });
      void qc.invalidateQueries({ queryKey: platformKeys.stats });
      onCreated(org);
    },
    onError: (err) => setError(errorMessage(err, t)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = CreateOrgBody.safeParse({ name, slug, ownerEmail: ownerEmail.trim(), ownerName });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      setError(t(`platform.orgs.invalid.${typeof field === 'string' ? field : 'generic'}`));
      return;
    }
    setError(null);
    create.mutate(parsed.data);
  };

  return (
    <AppDialog title={t('platform.orgs.create')} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-6" data-testid="create-org-form">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="org-name">{t('platform.orgs.name')}</FieldLabel>
            <Input
              id="org-name"
              value={name}
              autoFocus
              maxLength={80}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="org-slug">{t('platform.orgs.slug')}</FieldLabel>
            <Input
              id="org-slug"
              dir="ltr"
              className="font-mono"
              value={slug}
              maxLength={48}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
              }}
              required
            />
            <FieldDescription>{t('platform.orgs.slugHint')}</FieldDescription>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="org-owner-name">{t('platform.orgs.ownerName')}</FieldLabel>
              <Input id="org-owner-name" value={ownerName} maxLength={80} onChange={(e) => setOwnerName(e.target.value)} required />
            </Field>
            <Field>
              <FieldLabel htmlFor="org-owner-email">{t('platform.orgs.ownerEmail')}</FieldLabel>
              <Input id="org-owner-email" type="email" dir="ltr" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} required />
            </Field>
          </div>
          <FieldDescription>{t('platform.orgs.ownerHint')}</FieldDescription>
        </FieldGroup>
        {error && <FormError>{error}</FormError>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending && <Spinner />}
            {t('common.create')}
          </Button>
        </DialogFooter>
      </form>
    </AppDialog>
  );
}
