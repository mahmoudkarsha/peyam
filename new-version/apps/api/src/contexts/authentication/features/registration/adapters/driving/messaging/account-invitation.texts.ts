import type { EmailTexts } from "@/shared/email/email-writer.js";

/** What somebody reads whom a super admin invites. `{date}` is the last day of the link. */
export const ACCOUNT_INVITATION: EmailTexts = {
  ku: {
    subject: "Tu bo {platform} hatî vexwendin",
    text: "Tu hatî vexwendin ku li ser {platform} hesabekî çêkî. Bi vê navnîşana e-nameyê xwe tomar bike. Girêdan heta {date} derbasdar e.",
    action: "Hesabê min çêke",
  },
  ar: {
    subject: "تمت دعوتك إلى {platform}",
    text: "تمت دعوتك لإنشاء حساب على {platform}. سجّل بعنوان البريد هذا. الرابط صالح حتى {date}.",
    action: "إنشاء حسابي",
  },
  tr: {
    subject: "{platform} platformuna davet edildiniz",
    text: "{platform} üzerinde bir hesap oluşturmaya davet edildiniz. Bu e-posta adresiyle kaydolun. Bağlantı {date} tarihine kadar geçerlidir.",
    action: "Hesabımı oluştur",
  },
  en: {
    subject: "You are invited to {platform}",
    text: "You are invited to create an account on {platform}. Sign up with this address. The link works until {date}.",
    action: "Create my account",
  },
};
