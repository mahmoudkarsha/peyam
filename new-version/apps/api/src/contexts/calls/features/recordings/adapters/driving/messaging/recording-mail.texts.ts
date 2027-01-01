import type { EmailTexts } from "@/shared/email/email-writer.js";

/** To an owner: a call that had to be recorded wasn't. */
export const RECORDING_FAILED: EmailTexts = {
  ku: {
    subject: 'Bangek di "{org}" de nehate tomarkirin',
    text: 'Di dema bangekê de li "{org}" tomarker têk çû. Bang bi xwe qut nebû. Ji bo hûrguliyan rûpela Tomaran binêre.',
    action: "Tomaran veke",
  },
  ar: {
    subject: 'تعذّر تسجيل مكالمة في "{org}"',
    text: 'تعطّل المسجّل أثناء مكالمة في "{org}". لم تنقطع المكالمة نفسها. راجع صفحة التسجيلات للتفاصيل.',
    action: "فتح التسجيلات",
  },
  tr: {
    subject: '"{org}" kuruluşunda bir arama kaydedilemedi',
    text: '"{org}" kuruluşundaki bir arama sırasında kayıt başarısız oldu. Aramanın kendisi kesilmedi. Ayrıntılar için Kayıtlar sayfasına bakın.',
    action: "Kayıtları aç",
  },
  en: {
    subject: 'A call in "{org}" could not be recorded',
    text: 'The recorder failed during a call in "{org}". The call itself was not interrupted. See the Recordings page for details.',
    action: "Open recordings",
  },
};

/** To every member: from now on calls are recorded. Who can play one is part of the notice, and it is only the owners (ADR 0006). */
export const RECORDING_ON: EmailTexts = {
  ku: {
    subject: 'Bangên di "{org}" de êdî tên tomarkirin',
    text: 'Tomarkirina bangan di "{org}" de hate vekirin. Ji niha û pê ve her bang tê tomarkirin. Tenê xwediyên rêxistinê dikarin tomaran vekin.',
    action: "{platform} veke",
  },
  ar: {
    subject: 'يتم الآن تسجيل المكالمات في "{org}"',
    text: 'تم تفعيل تسجيل المكالمات في "{org}". من الآن فصاعدًا تُسجَّل كل مكالمة. لا يمكن فتح التسجيلات إلا لمالكي المؤسسة.',
    action: "فتح {platform}",
  },
  tr: {
    subject: '"{org}" kuruluşundaki aramalar artık kaydediliyor',
    text: '"{org}" kuruluşunda arama kaydı açıldı. Bundan sonra her arama kaydedilir. Kayıtları yalnızca kuruluşun sahipleri açabilir.',
    action: "{platform} uygulamasını aç",
  },
  en: {
    subject: 'Calls in "{org}" are now recorded',
    text: 'Call recording was turned on in "{org}". From now on every call is recorded. Only the owners of the organization can open recordings.',
    action: "Open {platform}",
  },
};

/** To every member: calls are no longer recorded. */
export const RECORDING_OFF: EmailTexts = {
  ku: {
    subject: 'Bangên di "{org}" de êdî nayên tomarkirin',
    text: 'Tomarkirina bangan di "{org}" de hate girtin. Bangên nû nayên tomarkirin.',
    action: "{platform} veke",
  },
  ar: {
    subject: 'لم تعد المكالمات في "{org}" تُسجَّل',
    text: 'تم إيقاف تسجيل المكالمات في "{org}". لن تُسجَّل المكالمات الجديدة.',
    action: "فتح {platform}",
  },
  tr: {
    subject: '"{org}" kuruluşundaki aramalar artık kaydedilmiyor',
    text: '"{org}" kuruluşunda arama kaydı kapatıldı. Yeni aramalar kaydedilmez.',
    action: "{platform} uygulamasını aç",
  },
  en: {
    subject: 'Calls in "{org}" are no longer recorded',
    text: 'Call recording was turned off in "{org}". New calls are not recorded.',
    action: "Open {platform}",
  },
};
