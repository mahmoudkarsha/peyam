import {
  PaperclipIcon,
  PencilIcon,
  ReplyIcon,
  SendHorizontalIcon,
  SmileIcon,
  ThumbsUpIcon,
  UploadIcon,
  XIcon,
} from 'lucide-react';
import { type ClipboardEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FileDto, MessageDto } from '@messenger/shared';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { uploadFile } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { emitWithAck, socket } from '@/lib/socket';
import { sounds } from '@/lib/sounds';
import { useChat } from '@/stores/chat';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { TypingDots } from './ChatBits';
import { messagePreview, messageTypeForMime } from './helpers';
import { VoiceComposer } from './voice/VoiceComposer';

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
  typing,
  onCancelContext,
}: {
  conversationId: string;
  readOnly: boolean;
  replyTo: MessageDto | null;
  editing: MessageDto | null;
  /** "Ana is typing…" for groups (shown above the input). */
  typing: string | null;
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
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const typingState = useRef<{ active: boolean; last: number; timer?: ReturnType<typeof setTimeout> }>({ active: false, last: 0 });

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
    const main = document.querySelector('[data-chat-main]');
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

  if (readOnly) {
    return (
      <div
        className="shrink-0 border-t bg-background px-4 py-3 text-center text-sm text-muted-foreground"
        data-testid="composer-readonly"
      >
        {t('chat.channelReadOnly')}
      </div>
    );
  }

  const contextMsg = editing ?? replyTo;
  const hasText = Boolean(text.trim());
  return (
    <>
      {dragging && (
        <div className="pointer-events-none absolute inset-3 z-30 grid place-items-center rounded-3xl border-2 border-dashed border-primary bg-primary/10 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2 text-primary">
            <UploadIcon className="size-8" />
            <span className="font-semibold">{t('chat.dropFiles')}</span>
          </div>
        </div>
      )}
      <div
        className="shrink-0 bg-chat px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:px-4"
        data-testid="composer"
      >
        <div className="mx-auto max-w-3xl">
          <div className="flex h-5 items-center gap-1.5 px-3 text-xs text-primary" data-testid="typing-line">
            {typing && (
              <>
                <TypingDots />
                <span className="truncate">{typing}</span>
              </>
            )}
          </div>
          {uploads.length > 0 && (
            <div className="mb-2 space-y-1.5">
              {uploads.map((u) => (
                <div key={u.id} className="flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm shadow-xs" data-testid="upload-item">
                  <PaperclipIcon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{u.name}</span>
                  <Progress value={Math.round(u.progress * 100)} className="w-24" />
                  <Button variant="ghost" size="icon-xs" onClick={() => u.abort.abort()} aria-label={t('common.cancel')}>
                    <XIcon />
                  </Button>
                </div>
              ))}
            </div>
          )}
          <div className="overflow-hidden rounded-[1.6rem] border bg-card shadow-sm transition-shadow focus-within:ring-3 focus-within:ring-ring/20">
            {contextMsg && (
              <div className="flex items-center gap-3 border-b bg-muted/50 px-4 py-2" data-testid="composer-context">
                {editing ? <PencilIcon className="size-4 shrink-0 text-primary" /> : <ReplyIcon className="size-4 shrink-0 text-primary" />}
                <div className="min-w-0 flex-1 border-s-2 border-primary ps-2.5">
                  <div className="text-xs font-semibold text-primary">
                    {editing
                      ? t('message.editing')
                      : t('message.replyingTo', { name: members[contextMsg.senderId]?.name ?? '' })}
                  </div>
                  <div className="truncate text-sm text-muted-foreground">{messagePreview(contextMsg, t)}</div>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="rounded-full"
                  onClick={() => {
                    if (editing) setText('');
                    onCancelContext();
                  }}
                  aria-label={t('common.cancel')}
                >
                  <XIcon />
                </Button>
              </div>
            )}
            <VoiceComposer disabled={Boolean(editing)} onSend={(file) => void uploadAndSend(file, 'voice')}>
              {(mic) => (
                <div className="flex items-end gap-0.5 p-1.5">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="ghost" size="icon-lg" className="shrink-0 rounded-full text-muted-foreground" aria-label={t('chat.emoji')}>
                        <SmileIcon className="size-5" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent side="top" align="start" className="w-72 p-2" onOpenAutoFocus={(e) => e.preventDefault()}>
                      <div className="grid grid-cols-8 gap-0.5" data-testid="emoji-panel">
                        {EMOJIS.map((e) => (
                          <button
                            key={e}
                            type="button"
                            className="grid aspect-square place-items-center rounded-md text-xl transition-transform hover:scale-110 hover:bg-muted"
                            onClick={() => {
                              setText((v) => v + e);
                              taRef.current?.focus();
                            }}
                          >
                            {e}
                          </button>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                  {!editing && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-lg"
                          className="shrink-0 rounded-full text-muted-foreground"
                          onClick={() => fileRef.current?.click()}
                          aria-label={t('chat.attach')}
                        >
                          <PaperclipIcon className="size-5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>{t('chat.attach')}</TooltipContent>
                    </Tooltip>
                  )}
                  <input
                    ref={fileRef}
                    type="file"
                    multiple
                    hidden
                    onChange={(e) => {
                      onFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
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
                    aria-label={t('chat.typeMessage')}
                    className="max-h-44 min-h-9 flex-1 resize-none self-center bg-transparent px-1.5 py-2 text-[15px] leading-5 outline-none placeholder:text-muted-foreground scrollbar-thin"
                  />
                  {hasText ? (
                    <Button
                      size="icon-lg"
                      className="size-10 shrink-0 rounded-full"
                      onClick={() => void submit()}
                      aria-label={t('chat.send')}
                      data-testid="send"
                    >
                      {editing ? <PencilIcon /> : <SendHorizontalIcon className="size-[18px] rtl:-scale-x-100" />}
                    </Button>
                  ) : (
                    !editing && (
                      <>
                        {mic}
                        <Button
                          variant="ghost"
                          size="icon-lg"
                          className="shrink-0 rounded-full text-muted-foreground"
                          onClick={() => {
                            sounds.play('sent');
                            void send(conversationId, { type: 'like' });
                          }}
                          aria-label={t('chat.like')}
                          data-testid="send-like"
                        >
                          <ThumbsUpIcon className="size-5" />
                        </Button>
                      </>
                    )
                  )}
                </div>
              )}
            </VoiceComposer>
          </div>
        </div>
      </div>
    </>
  );
}
