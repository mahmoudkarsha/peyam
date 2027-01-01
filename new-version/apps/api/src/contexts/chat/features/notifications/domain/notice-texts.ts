import type { Locale } from "@/shared/languages/locale.js";

type Texts = Readonly<Record<Locale, string>>;

/** What was sent, when it isn't a text. */
export type AttachmentKind = "FILE" | "IMAGE" | "AUDIO" | "VOICE" | "VIDEO";

/** In place of a text: what somebody sent. */
export const ATTACHMENTS: Readonly<Record<AttachmentKind, Texts>> = {
  FILE: { ku: "Pel", ar: "ملف", tr: "Dosya", en: "File" },
  IMAGE: { ku: "Wêne", ar: "صورة", tr: "Fotoğraf", en: "Photo" },
  AUDIO: { ku: "Pela dengî", ar: "ملف صوتي", tr: "Ses dosyası", en: "Audio" },
  VOICE: {
    ku: "Peyama dengî",
    ar: "رسالة صوتية",
    tr: "Sesli mesaj",
    en: "Voice message",
  },
  VIDEO: { ku: "Vîdyo", ar: "فيديو", tr: "Video", en: "Video" },
};

/** On an iPhone, which shows a call instead of ringing. It is still true when the call is over. */
export const CALL: Texts = {
  ku: "Bang",
  ar: "مكالمة",
  tr: "Arama",
  en: "Call",
};

/** Who can play a recording is part of the notice, and it is only the owners (ADR 0006). The same words as in the email. */
export const RECORDING_ON: Texts = {
  ku: 'Bangên di "{org}" de êdî tên tomarkirin. Tenê xwediyên rêxistinê dikarin tomaran vekin.',
  ar: 'يتم الآن تسجيل المكالمات في "{org}". لا يمكن فتح التسجيلات إلا لمالكي المؤسسة.',
  tr: '"{org}" kuruluşundaki aramalar artık kaydediliyor. Kayıtları yalnızca kuruluşun sahipleri açabilir.',
  en: 'Calls in "{org}" are now recorded. Only the owners of the organization can open recordings.',
};

/** The same words as in the email. */
export const RECORDING_OFF: Texts = {
  ku: 'Bangên di "{org}" de êdî nayên tomarkirin.',
  ar: 'لم تعد المكالمات في "{org}" تُسجَّل.',
  tr: '"{org}" kuruluşundaki aramalar artık kaydedilmiyor.',
  en: 'Calls in "{org}" are no longer recorded.',
};
