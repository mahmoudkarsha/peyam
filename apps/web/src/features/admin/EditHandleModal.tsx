import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage, Modal } from '@/components/ui';
import { api } from '@/lib/api';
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
    <Modal title={t('admin.members.editHandleFor', { name: member.name })} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="member-handle">{t('admin.members.handle')}</label>
          <div className="adm-input-prefix">
            <span className="muted">@</span>
            <input
              id="member-handle"
              className="input"
              value={handle}
              autoFocus
              maxLength={33}
              onChange={(e) => setHandle(e.target.value)}
            />
          </div>
          <span className="hint">{t('admin.members.handleHint')}</span>
          {error && <span className="error-text">{error}</span>}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn" disabled={save.isPending}>
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
