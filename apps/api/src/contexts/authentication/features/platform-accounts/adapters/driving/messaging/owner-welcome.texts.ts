import type { EmailTexts } from "@/shared/email/email-writer.js";

/** What the owner of a new customer reads. `{org}` is their organization. */
export const OWNER_WELCOME: EmailTexts = {
  ku: {
    subject: "Rêxistina te {org} li ser {platform} amade ye",
    text: "Hesabek ji te re wekî xwedîyê {org} hate çêkirin. Ji bo destpêkirinê şîfreya xwe diyar bike.",
    action: "Şîfreyê diyar bike",
  },
  ar: {
    subject: "مؤسستك {org} جاهزة على {platform}",
    text: "تم إنشاء حساب لك بصفتك مالك {org}. عيّن كلمة المرور للبدء.",
    action: "تعيين كلمة المرور",
  },
  tr: {
    subject: "{org} kuruluşunuz {platform} üzerinde hazır",
    text: "{org} sahibi olarak sizin için bir hesap oluşturuldu. Başlamak için şifrenizi belirleyin.",
    action: "Şifre belirle",
  },
  en: {
    subject: "Your organization {org} is ready on {platform}",
    text: "An account was created for you as the owner of {org}. Set your password to get started.",
    action: "Set password",
  },
};
