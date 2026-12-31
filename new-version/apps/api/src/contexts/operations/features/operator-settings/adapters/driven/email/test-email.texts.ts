import type { EmailTexts } from "@/shared/email/email-writer.js";

/** What "Send test email" sends. */
export const TEST_EMAIL: EmailTexts = {
  ku: {
    subject: "E-nameya ceribandinê ji {platform}",
    text: "Ev e-name nîşan dide ku servera e-nameyê dixebite. Rêveberekî platformê ew ji konsola rêveberiyê şand.",
  },
  ar: {
    subject: "رسالة تجريبية من {platform}",
    text: "تُظهر هذه الرسالة أن خادم البريد يعمل. أرسلها أحد مسؤولي المنصة من لوحة الإدارة.",
  },
  tr: {
    subject: "{platform} test e-postası",
    text: "Bu e-posta, e-posta sunucusunun çalıştığını gösterir. Bir platform yöneticisi yönetim konsolundan gönderdi.",
  },
  en: {
    subject: "Test email from {platform}",
    text: "This email shows that the mail server works. A super admin sent it from the operations console.",
  },
};
