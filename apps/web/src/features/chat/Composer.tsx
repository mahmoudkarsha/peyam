import { type ClipboardEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FileDto, MessageDto } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { errorMessage } from '@/components/ui';
import { uploadFile } from '@/lib/api';
import { useClickOutside, useNow } from '@/lib/hooks';
import { emitWithAck, socket } from '@/lib/socket';
import { sounds } from '@/lib/sounds';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { messagePreview, messageTypeForMime } from './helpers';

const EMOJIS =
  '😀 😁 😂 🤣 😊 😍 😘 😎 🤩 🙂 😉 😇 🤗 🤔 😐 😴 😢 😭 😡 😱 🥳 🤝 👍 👎 👏 🙏 💪 👌 ✌️ 🤞 👋 🙌 ❤️ 🧡 💛 💚 💙 💜 🖤 💔 🔥 ⭐ ✨ 🎉 🎁 ☕ 🌹 🌸 🌙 ☀️ ⚡ ✅ ❌ ❓ ❗ 💯 📌 📎 📷 🎤 🎵 📅 ⏰ 🚗 ✈️ 🏠'.split(' ');

interface Upload {
  id: string;
  name: string;
  progress: number;
  abort: AbortController;
}

export function Composer({
  conversationId,
  readOnly,
  replyTo,
  editing,
  onCancelContext,
}: {
  conversationId: string;
  readOnly: boolean;
  replyTo: MessageDto | null;
  editing: MessageDto | null;
  onCancelContext: () => void;
}) {
  const { t } = useTranslation();
  const send = useChat((s) => s.send);
  const members = useChat((s) => s.members);
  const maxMB = useSession((s) => s.me?.active?.settings.maxUploadMB ?? 100);
  // Draft per conversation survives switching chats (ChatView remounts per conversation).
  const draftKey = `draft:${conversationId}`;
  const [text, setText] = useState(() => sessionStorage.getItem(draftKey) ?? '');
  const [editId, setEditId] = useState<string | null>(null);
  // Entering edit mode loads the message text (adjusting state during render, not in an effect).
  if ((editing?.id ?? null) !== editId) {
    setEditId(editing?.id ?? null);
    if (editing) setText(editing.text ?? '');
  }
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);
  const typingState = useRef<{ active: boolean; last: number; timer?: ReturnType<typeof setTimeout> }>({ active: false, last: 0 });
  useClickOutside(emojiRef, () => setEmojiOpen(false));

  useEffect(() => {
    if (text) sessionStorage.setItem(draftKey, text);
    else sessionStorage.removeItem(draftKey);
  }, [text, draftKey]);

  useEffect(() => {
    if (editing) taRef.current?.focus();
  }, [editing]);
  useEffect(() => {
    if (replyTo) taRef.current?.focus();
  }, [replyTo]);

  // Auto-grow textarea.
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 180)}px`;
  }, [text]);

  const stopTyping = () => {
    const s = typingState.current;
    if (s.timer) clearTimeout(s.timer);
    if (s.active) socket.emit('typing', { conversationId, typing: false });
    s.active = false;
  };
  useEffect(() => stopTyping, [conversationId]); // eslint-disable-line react-hooks/exhaustive-deps

  const onTyping = () => {
    const s = typingState.current;
    const now = Date.now();
    if (!s.active || now - s.last > 3000) {
      socket.emit('typing', { conversationId, typing: true });
      s.active = true;
      s.last = now;
    }
    if (s.timer) clearTimeout(s.timer);
    s.timer = setTimeout(stopTyping, 4000);
  };

  const submit = async () => {
    const value = text.trim();
    if (editing) {
      if (!value) return;
      try {
        await emitWithAck('message:edit', { messageId: editing.id, text: value });
        setText('');
        onCancelContext();
      } catch (err) {
        toast(errorMessage(err, t), 'error');
      }
      return;
    }
    if (!value) return;
    setText('');
    stopTyping();
    sounds.play('sent');
    await send(conversationId, { type: 'text', text: value, replyToId: replyTo?.id });
    onCancelContext();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    } else if (e.key === 'Escape' && (editing || replyTo)) {
      setText(editing ? '' : text);
      onCancelContext();
    }
  };

  const uploadAndSend = async (file: File, forcedType?: MessageDto['type']) => {
    if (file.size > maxMB * 1024 * 1024) {
      toast(t('errors.FILE_TOO_LARGE_MB', { mb: maxMB }), 'error');
      return;
    }
    const id = crypto.randomUUID();
    const abort = new AbortController();
    setUploads((u) => [...u, { id, name: file.name, progress: 0, abort }]);
    try {
      const dto = await uploadFile<FileDto>(file, file.name, 'message', (p) =>
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress: p } : x))),
        abort.signal,
      );
      await send(conversationId, {
        type: forcedType ?? messageTypeForMime(dto.mime),
        fileId: dto.fileId,
        replyToId: replyTo?.id,
      });
      onCancelContext();
    } catch (err) {
      if ((err as { code?: string }).code !== 'ABORTED') toast(errorMessage(err, t), 'error');
    } finally {
      setUploads((u) => u.filter((x) => x.id !== id));
    }
  };

  const onFiles = (files: FileList | File[] | null) => {
    if (!files) return;
    for (const f of Array.from(files).slice(0, 10)) void uploadAndSend(f);
  };

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files);
    if (files.length) {
      e.preventDefault();
      onFiles(files);
    }
  };

  // Drag & drop anywhere over the chat (preventDefault keeps the browser from navigating).
  useEffect(() => {
    if (readOnly) return;
    const main = document.querySelector('.chat-main');
    if (!main) return;
    let depth = 0;
    const enter = (e: Event) => {
      if (!(e as DragEvent).dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: Event) => e.preventDefault();
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const drop = (e: Event) => {
      e.preventDefault();
      depth = 0;
      setDragging(false);
      onFiles((e as DragEvent).dataTransfer?.files ?? null);
    };
    main.addEventListener('dragenter', enter);
    main.addEventListener('dragover', over);
    main.addEventListener('dragleave', leave);
    main.addEventListener('drop', drop);
    return () => {
      main.removeEventListener('dragenter', enter);
      main.removeEventListener('dragover', over);
      main.removeEventListener('dragleave', leave);
      main.removeEventListener('drop', drop);
    };
  });

  if (readOnly) return <div className="composer composer-readonly">{t('chat.channelReadOnly')}</div>;

  const contextMsg = editing ?? replyTo;
  return (
    <div className="composer">
      {dragging && <div className="drop-overlay">{t('chat.dropFiles')}</div>}
      {uploads.length > 0 && (
        <div className="uploads">
          {uploads.map((u) => (
            <div key={u.id} className="upload-item">
              <Icon name="paperclip" size={14} />
              <span className="truncate" style={{ maxWidth: 200 }}>{u.name}</span>
              <progress value={u.progress} max={1} />
              <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => u.abort.abort()} aria-label={t('common.cancel')}>
                <Icon name="x" size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
      {contextMsg && (
        <div className="composer-context">
          <Icon name={editing ? 'edit' : 'reply'} size={16} />
          <div className="body">
            <div style={{ fontWeight: 700 }}>
              {editing ? t('message.editing') : t('message.replyingTo', { name: members[contextMsg.senderId]?.name ?? '' })}
            </div>
            <div className="truncate muted">{messagePreview(contextMsg, t)}</div>
          </div>
          <button
            className="icon-btn"
            onClick={() => {
              if (editing) setText('');
              onCancelContext();
            }}
            aria-label={t('common.cancel')}
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      )}
      <VoiceOrText
        text={text}
        editing={Boolean(editing)}
        onSendVoice={(file) => void uploadAndSend(file, 'voice')}
        renderInput={() => (
          <>
            <div className="menu-anchor" ref={emojiRef}>
              <button className="icon-btn" onClick={() => setEmojiOpen((v) => !v)} aria-label={t('chat.emoji')}>
                <Icon name="smile" />
              </button>
              {emojiOpen && (
                <div className="emoji-panel">
                  {EMOJIS.map((e) => (
                    <button key={e} onClick={() => { setText((v) => v + e); taRef.current?.focus(); }}>
                      {e}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {!editing && (
              <button className="icon-btn" onClick={() => fileRef.current?.click()} aria-label={t('chat.attach')}>
                <Icon name="paperclip" />
              </button>
            )}
            <input ref={fileRef} type="file" multiple hidden onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
            <textarea
              ref={taRef}
              rows={1}
              placeholder={t('chat.typeMessage')}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (!editing) onTyping();
              }}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              maxLength={10_000}
            />
            {text.trim() ? (
              <button className="icon-btn send-btn" onClick={() => void submit()} aria-label={t('chat.send')}>
                <Icon name={editing ? 'check' : 'send'} />
              </button>
            ) : (
              !editing && (
                <button className="icon-btn" onClick={() => { sounds.play('sent'); void send(conversationId, { type: 'like' }); }} aria-label={t('chat.like')}>
                  <Icon name="like" />
                </button>
              )
            )}
          </>
        )}
      />
    </div>
  );
}

/** Switches the input row to a recording UI while a voice note is recorded. */
function VoiceOrText({
  text,
  editing,
  onSendVoice,
  renderInput,
}: {
  text: string;
  editing: boolean;
  onSendVoice: (f: File) => void;
  renderInput: () => React.ReactNode;
}) {
  const { t } = useTranslation();
  const [recording, setRecording] = useState<{ started: number } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const cancelled = useRef(false);
  const now = useNow(500);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported(m));
      const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      cancelled.current = false;
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (cancelled.current || chunks.current.length === 0) return;
        const type = r.mimeType || 'audio/webm';
        const ext = type.includes('ogg') ? 'ogg' : type.includes('mp4') ? 'm4a' : 'webm';
        onSendVoice(new File(chunks.current, `voice-${Date.now()}.${ext}`, { type }));
      };
      r.start(250);
      recorder.current = r;
      setRecording({ started: Date.now() });
    } catch {
      toast(t('errors.MIC_DENIED'), 'error');
    }
  };

  const stop = (cancel: boolean) => {
    cancelled.current = cancel;
    if (recorder.current?.state !== 'inactive') recorder.current?.stop();
    recorder.current = null;
    setRecording(null);
  };

  useEffect(() => () => stop(true), []);

  if (recording) {
    const secs = Math.floor((now - recording.started) / 1000);
    return (
      <div className="composer-row">
        <button className="icon-btn" onClick={() => stop(true)} aria-label={t('common.cancel')}>
          <Icon name="trash" />
        </button>
        <div className="recording">
          <span className="rec-dot" />
          {t('chat.recording')} {String(Math.floor(secs / 60)).padStart(2, '0')}:{String(secs % 60).padStart(2, '0')}
        </div>
        <button className="icon-btn send-btn" onClick={() => stop(false)} aria-label={t('chat.send')}>
          <Icon name="send" />
        </button>
      </div>
    );
  }
  return (
    <div className="composer-row">
      {renderInput()}
      {!text.trim() && !editing && 'MediaRecorder' in window && (
        <button className="icon-btn" onClick={() => void start()} aria-label={t('chat.recordVoice')}>
          <Icon name="mic" />
        </button>
      )}
    </div>
  );
}
