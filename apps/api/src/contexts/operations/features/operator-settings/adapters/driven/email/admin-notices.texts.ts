import type { EmailTexts } from "@/shared/email/email-writer.js";

/** What super admins read when one of them changed the mail server. `{by}` is that person's address, `{host}` the new server. */
export const MAIL_SERVER_CHANGED: EmailTexts = {
  ku: {
    subject: "Servera e-nameyê ya {platform} hat guhertin",
    text: "{by} servera e-nameyê ya {platform} guhert. Niha ev e: {host}. Heke tu nizanî çima, jê bipirse û li tomara guhertinan binêre.",
    action: "Di konsola rêveberiyê de binêre",
  },
  ar: {
    subject: "تم تغيير خادم البريد في {platform}",
    text: "قام {by} بتغيير خادم البريد في {platform}. الخادم الآن هو: {host}. إذا لم تكن تعرف السبب، فاسأله وراجع سجل التغييرات.",
    action: "عرض في لوحة الإدارة",
  },
  tr: {
    subject: "{platform} e-posta sunucusu değiştirildi",
    text: "{by}, {platform} e-posta sunucusunu değiştirdi. Yeni sunucu: {host}. Nedenini bilmiyorsanız kendisine sorun ve değişiklik kayıtlarına bakın.",
    action: "Yönetim konsolunda göster",
  },
  en: {
    subject: "The mail server of {platform} was changed",
    text: "{by} changed the mail server of {platform}. It is now: {host}. If you don't know why, ask them, and look at the audit log.",
    action: "Look at it in the operations console",
  },
};

/** The same when there is none any more. */
export const MAIL_SERVER_REMOVED: EmailTexts = {
  ku: {
    subject: "Servera e-nameyê ya {platform} hat rakirin",
    text: "{by} servera e-nameyê ya {platform} rakir. Êdî kes e-nameyan wernagire. Heke tu nizanî çima, jê bipirse û li tomara guhertinan binêre.",
    action: "Di konsola rêveberiyê de binêre",
  },
  ar: {
    subject: "تمت إزالة خادم البريد في {platform}",
    text: "قام {by} بإزالة خادم البريد في {platform}. لن يتلقى أحد أي رسائل بعد الآن. إذا لم تكن تعرف السبب، فاسأله وراجع سجل التغييرات.",
    action: "عرض في لوحة الإدارة",
  },
  tr: {
    subject: "{platform} e-posta sunucusu kaldırıldı",
    text: "{by}, {platform} e-posta sunucusunu kaldırdı. Artık kimse e-posta almıyor. Nedenini bilmiyorsanız kendisine sorun ve değişiklik kayıtlarına bakın.",
    action: "Yönetim konsolunda göster",
  },
  en: {
    subject: "The mail server of {platform} was removed",
    text: "{by} removed the mail server of {platform}. Nobody gets emails any more. If you don't know why, ask them, and look at the audit log.",
    action: "Look at it in the operations console",
  },
};
