import type { EmailTexts } from "@/shared/email/email-writer.js";
import type { LoginEmailJob } from "./login-mail.js";

/** What the emails of the login say. */
export const LOGIN_EMAIL_TEXTS: Readonly<
  Record<LoginEmailJob["email"], EmailTexts>
> = {
  "confirm-address": {
    ku: {
      subject: "Navnîşana e-nameya xwe piştrast bike",
      text: "Ji kerema xwe navnîşana e-nameya xwe ji bo {platform} piştrast bike.",
      action: "E-nameyê piştrast bike",
    },
    ar: {
      subject: "تأكيد عنوان بريدك الإلكتروني",
      text: "يرجى تأكيد عنوان بريدك الإلكتروني لـ {platform}.",
      action: "تأكيد البريد",
    },
    tr: {
      subject: "E-posta adresinizi doğrulayın",
      text: "Lütfen {platform} için e-posta adresinizi doğrulayın.",
      action: "E-postayı doğrula",
    },
    en: {
      subject: "Verify your email address",
      text: "Please confirm your email address for {platform}.",
      action: "Verify email",
    },
  },
  "reset-password": {
    ku: {
      subject: "Şîfreya xwe ya {platform} nû bike",
      text: "Kesekî daxwaza nûkirina şîfreya hesabê te kir. Heke ne tu bû, vê e-nameyê paşguh bike.",
      action: "Şîfreyeke nû hilbijêre",
    },
    ar: {
      subject: "إعادة تعيين كلمة مرور {platform}",
      text: "طلب أحدهم إعادة تعيين كلمة مرور حسابك. إذا لم تكن أنت، تجاهل هذه الرسالة.",
      action: "اختر كلمة مرور جديدة",
    },
    tr: {
      subject: "{platform} şifrenizi sıfırlayın",
      text: "Hesabınız için şifre sıfırlama istendi. Bu siz değilseniz bu e-postayı yok sayın.",
      action: "Yeni şifre belirle",
    },
    en: {
      subject: "Reset your {platform} password",
      text: "Someone requested a password reset for your account. If it was not you, ignore this email.",
      action: "Choose a new password",
    },
  },
};
