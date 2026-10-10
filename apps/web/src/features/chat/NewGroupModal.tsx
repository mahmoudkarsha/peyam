import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { ConversationDto } from '@messenger/shared';
import { errorMessage, Modal } from '@/components/ui';
import { api } from '@/lib/api';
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
    <Modal title={type === 'channel' ? t('chat.newChannel') : t('chat.newGroup')} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="gname">{t('groups.name')}</label>
          <input id="gname" className="input" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          {type === 'channel' && <span className="hint">{t('groups.channelHint')}</span>}
        </div>
        <div className="field">
          <label>{t('groups.members')}</label>
          <MemberPicker selected={memberIds} onChange={setMemberIds} />
        </div>
        {error && <p className="error-text">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn" disabled={busy || !name.trim()}>{t('common.create')}</button>
        </div>
      </form>
    </Modal>
  );
}
