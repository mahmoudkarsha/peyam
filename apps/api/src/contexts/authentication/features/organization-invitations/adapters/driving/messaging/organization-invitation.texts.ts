import type { EmailTexts } from "@/shared/email/email-writer.js";

/**
 * What somebody reads who is invited into an organization. They may not know us, so nothing that the inviter wrote is in the subject, and
 * the text says what to do when they don't know the names. `{date}` is the last day of the link.
 */
export const ORGANIZATION_INVITATION: EmailTexts = {
  ku: {
    subject: "Tu bo rêxistinekê li ser {platform} hatî vexwendin",
    text: '"{inviter}" tu vexwendî ku tevlî "{org}" bibî li ser {platform}. Girêdan heta {date} derbasdar e. Heke tu wan nas nakî, vê e-nameyê paşguh bike.',
    action: "Vexwendinê qebûl bike",
  },
  ar: {
    subject: "تمت دعوتك للانضمام إلى مؤسسة على {platform}",
    text: 'قام "{inviter}" بدعوتك للانضمام إلى "{org}" على {platform}. الرابط صالح حتى {date}. إذا كنت لا تعرفهم، فتجاهل هذه الرسالة.',
    action: "قبول الدعوة",
  },
  tr: {
    subject: "{platform} üzerinde bir kuruluşa davet edildiniz",
    text: '"{inviter}" sizi {platform} üzerinde "{org}" kuruluşuna katılmaya davet etti. Bağlantı {date} tarihine kadar geçerlidir. Onları tanımıyorsanız bu e-postayı yok sayın.',
    action: "Daveti kabul et",
  },
  en: {
    subject: "You are invited to an organization on {platform}",
    text: '"{inviter}" invited you to join "{org}" on {platform}. The link works until {date}. If you don\'t know them, ignore this email.',
    action: "Accept invitation",
  },
};
