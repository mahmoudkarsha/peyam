import type { Locale } from '@messenger/shared';
import type { MailMessage } from './mail.service.js';

type TemplateId = 'invitation' | 'resetPassword' | 'verifyEmail' | 'ownerWelcome';

interface Strings {
  subject: string;
  body: string;
  action: string;
}

/** {org}, {inviter}, {url} placeholders. */
const T: Record<Locale, Record<TemplateId, Strings>> = {
  en: {
    invitation: {
      subject: 'You are invited to {org} on Messenger',
      body: '{inviter} invited you to join {org} on Messenger.',
      action: 'Accept invitation',
    },
    resetPassword: {
      subject: 'Reset your Messenger password',
      body: 'Someone requested a password reset for your account. If it was not you, ignore this email.',
      action: 'Choose a new password',
    },
    verifyEmail: {
      subject: 'Verify your email address',
      body: 'Please confirm your email address for Messenger.',
      action: 'Verify email',
    },
    ownerWelcome: {
      subject: 'Your organization {org} is ready on Messenger',
      body: 'An account was created for you as the owner of {org}. Set your password to get started.',
      action: 'Set password',
    },
  },
  ku: {
    invitation: {
      subject: 'Tu bo {org} li ser Messenger hatî vexwendin',
      body: '{inviter} tu vexwendî ku tevlî {org} bibî li ser Messenger.',
      action: 'Vexwendinê qebûl bike',
    },
    resetPassword: {
      subject: 'Şîfreya xwe ya Messenger nû bike',
      body: 'Kesekî daxwaza nûkirina şîfreya hesabê te kir. Heke ne tu bû, vê e-nameyê paşguh bike.',
      action: 'Şîfreyeke nû hilbijêre',
    },
    verifyEmail: {
      subject: 'Navnîşana e-nameya xwe piştrast bike',
      body: 'Ji kerema xwe navnîşana e-nameya xwe ji bo Messenger piştrast bike.',
      action: 'E-nameyê piştrast bike',
    },
    ownerWelcome: {
      subject: 'Rêxistina te {org} li ser Messenger amade ye',
      body: 'Hesabek ji te re wekî xwedîyê {org} hate çêkirin. Ji bo destpêkirinê şîfreya xwe diyar bike.',
      action: 'Şîfreyê diyar bike',
    },
  },
  ar: {
    invitation: {
      subject: 'تمت دعوتك للانضمام إلى {org} على Messenger',
      body: 'قام {inviter} بدعوتك للانضمام إلى {org} على Messenger.',
      action: 'قبول الدعوة',
    },
    resetPassword: {
      subject: 'إعادة تعيين كلمة مرور Messenger',
      body: 'طلب أحدهم إعادة تعيين كلمة مرور حسابك. إذا لم تكن أنت، تجاهل هذه الرسالة.',
      action: 'اختر كلمة مرور جديدة',
    },
    verifyEmail: {
      subject: 'تأكيد عنوان بريدك الإلكتروني',
      body: 'يرجى تأكيد عنوان بريدك الإلكتروني لـ Messenger.',
      action: 'تأكيد البريد',
    },
    ownerWelcome: {
      subject: 'مؤسستك {org} جاهزة على Messenger',
      body: 'تم إنشاء حساب لك بصفتك مالك {org}. عيّن كلمة المرور للبدء.',
      action: 'تعيين كلمة المرور',
    },
  },
  tr: {
    invitation: {
      subject: "Messenger'da {org} kuruluşuna davet edildiniz",
      body: "{inviter} sizi Messenger'da {org} kuruluşuna katılmaya davet etti.",
      action: 'Daveti kabul et',
    },
    resetPassword: {
      subject: 'Messenger şifrenizi sıfırlayın',
      body: 'Hesabınız için şifre sıfırlama istendi. Bu siz değilseniz bu e-postayı yok sayın.',
      action: 'Yeni şifre belirle',
    },
    verifyEmail: {
      subject: 'E-posta adresinizi doğrulayın',
      body: 'Lütfen Messenger için e-posta adresinizi doğrulayın.',
      action: 'E-postayı doğrula',
    },
    ownerWelcome: {
      subject: "{org} kuruluşunuz Messenger'da hazır",
      body: '{org} sahibi olarak sizin için bir hesap oluşturuldu. Başlamak için şifrenizi belirleyin.',
      action: 'Şifre belirle',
    },
  },
};

function fill(s: string, vars: Record<string, string>): string {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function renderMail(
  id: TemplateId,
  locale: Locale | string | undefined,
  to: string,
  vars: { url: string; org?: string; inviter?: string },
): MailMessage {
  const lang: Locale = (['ku', 'ar', 'tr', 'en'] as const).includes(locale as Locale)
    ? (locale as Locale)
    : 'en';
  const s = T[lang][id];
  const v = { org: vars.org ?? '', inviter: vars.inviter ?? '', url: vars.url };
  const subject = fill(s.subject, v);
  const body = fill(s.body, v);
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  return {
    to,
    subject,
    text: `${body}\n\n${s.action}: ${vars.url}\n`,
    html: `<div dir="${dir}" style="font-family:sans-serif;max-width:520px">
<p>${escapeHtml(body)}</p>
<p><a href="${escapeHtml(vars.url)}" style="display:inline-block;padding:10px 18px;background:#2563eb;color:#fff;border-radius:6px;text-decoration:none">${escapeHtml(s.action)}</a></p>
<p style="color:#666;font-size:12px">${escapeHtml(vars.url)}</p></div>`,
  };
}
