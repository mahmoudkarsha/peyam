import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ORG_ROLES } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Avatar, Confirm, errorMessage } from '@/components/ui';
import { lastSeenLabel } from '@/features/chat/helpers';
import { api } from '@/lib/api';
import { toast } from '@/stores/toasts';
import { type AdminMember, adminKeys, type OrgRoleName } from './api';
import { EditHandleModal } from './EditHandleModal';

type Dialog = 'handle' | 'revoke' | 'remove' | null;

export function MemberRow({
  member: m,
  isSelf,
  callerIsOwner,
}: {
  member: AdminMember;
  isSelf: boolean;
  callerIsOwner: boolean;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(null);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: adminKeys.members });
    void qc.invalidateQueries({ queryKey: adminKeys.stats });
  };

  const patch = useMutation({
    mutationFn: (body: { role?: OrgRoleName; canCreateGroups?: boolean }) =>
      api(`/members/${encodeURIComponent(m.userId)}`, { method: 'PATCH', body }),
    onSuccess: () => {
      toast(t('admin.members.updated', { name: m.name }), 'success');
      invalidate();
    },
    onError: (err) => toast(errorMessage(err, t), 'error'),
  });

  const targetIsOwner = m.role === 'owner';
  // Admins cannot touch owners; nobody manages themselves here (except the handle).
  const locked = isSelf || (targetIsOwner && !callerIsOwner);
  const roleOptions = ORG_ROLES.filter((r) => callerIsOwner || r !== 'owner' || r === m.role);

  const revoke = async () => {
    try {
      const res = await api<{ revoked: number }>(`/members/${encodeURIComponent(m.userId)}/revoke-sessions`, {
        method: 'POST',
      });
      toast(t('admin.members.sessionsRevoked', { count: res?.revoked ?? 0 }), 'success');
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  const remove = async () => {
    try {
      await api(`/members/${encodeURIComponent(m.userId)}`, { method: 'DELETE' });
      toast(t('admin.members.removed', { name: m.name }), 'success');
      invalidate();
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  return (
    <tr>
      <td>
        <div className="adm-user">
          <Avatar name={m.name} src={m.image} seed={m.userId} size={36} online={m.online} />
          <div className="adm-user-meta">
            <span className="truncate">
              {m.name}
              {isSelf && <span className="muted"> ({t('admin.members.you')})</span>}
            </span>
            <span className="muted truncate">{m.email}</span>
          </div>
        </div>
      </td>
      <td className="adm-nowrap">
        {m.handle ? `@${m.handle}` : <span className="muted">—</span>}
        <button
          className="icon-btn"
          style={{ width: 30, height: 30 }}
          onClick={() => setDialog('handle')}
          aria-label={t('admin.members.editHandle')}
          title={t('admin.members.editHandle')}
        >
          <Icon name="edit" size={15} />
        </button>
      </td>
      <td>
        <select
          className="select"
          style={{ height: 34, minWidth: 110 }}
          value={m.role}
          disabled={locked || patch.isPending}
          aria-label={t('admin.members.role')}
          onChange={(e) => patch.mutate({ role: e.target.value as OrgRoleName })}
        >
          {!ORG_ROLES.includes(m.role as OrgRoleName) && <option value={m.role}>{m.role}</option>}
          {roleOptions.map((r) => (
            <option key={r} value={r}>
              {t(`roles.${r}`)}
            </option>
          ))}
        </select>
      </td>
      <td className="adm-nowrap">
        {m.online ? (
          <span className="pill ok">{t('presence.online')}</span>
        ) : (
          <span className="muted">{lastSeenLabel(m.lastSeen, t)}</span>
        )}
      </td>
      <td>
        <input
          type="checkbox"
          checked={m.canCreateGroups}
          disabled={locked || patch.isPending}
          aria-label={t('admin.members.canCreateGroups')}
          onChange={(e) => patch.mutate({ canCreateGroups: e.target.checked })}
        />
      </td>
      <td>
        <div className="adm-actions">
          <button
            className="icon-btn"
            disabled={isSelf}
            onClick={() => setDialog('revoke')}
            aria-label={t('admin.members.revokeSessions')}
            title={t('admin.members.revokeSessions')}
          >
            <Icon name="logout" size={18} />
          </button>
          <button
            className="icon-btn"
            disabled={locked}
            onClick={() => setDialog('remove')}
            aria-label={t('admin.members.remove')}
            title={t('admin.members.remove')}
          >
            <Icon name="trash" size={18} />
          </button>
        </div>
        {dialog === 'handle' && <EditHandleModal member={m} onClose={() => setDialog(null)} />}
        {dialog === 'revoke' && (
          <Confirm
            title={t('admin.members.revokeTitle', { name: m.name })}
            body={t('admin.members.revokeBody')}
            confirmLabel={t('admin.members.revokeSessions')}
            onConfirm={revoke}
            onClose={() => setDialog(null)}
          />
        )}
        {dialog === 'remove' && (
          <Confirm
            title={t('admin.members.removeTitle', { name: m.name })}
            body={t('admin.members.removeBody')}
            confirmLabel={t('admin.members.remove')}
            danger
            onConfirm={remove}
            onClose={() => setDialog(null)}
          />
        )}
      </td>
    </tr>
  );
}
