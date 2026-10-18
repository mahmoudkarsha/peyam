import type { Locale } from '@messenger/shared';
import type { MailMessage } from './mail.service.js';

type TemplateId =
  | 'invitation'
  | 'resetPassword'
  | 'verifyEmail'
  | 'ownerWelcome'
  | 'recordingOn'
  | 'recordingOff'
  | 'recordingFailed';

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
    recordingOn: {
      subject: 'Calls in {org} are now recorded',
      body: 'The owner of {org} turned on call recording. From now on every call in {org} is recorded. Only the organization owner and the platform administrator can access recordings.',
      action: 'Open Messenger',
    },
    recordingOff: {
      subject: 'Calls in {org} are no longer recorded',
      body: 'Call recording was turned off in {org}. New calls are not recorded.',
      action: 'Open Messenger',
    },
    recordingFailed: {
      subject: 'A call in {org} could not be recorded',
      body: 'The recorder failed during a call in {org}. The call itself was not interrupted. Check the Recordings page for details.',
      action: 'Open recordings',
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
    recordingOn: {
      subject: 'Bangên di {org} de êdî tên tomarkirin',
      body: 'Xwedîyê {org} tomarkirina bangan vekir. Ji niha û pê ve her bangek di {org} de tê tomarkirin. Tenê xwedîyê rêxistinê û rêveberê platformê dikarin tomaran bibînin.',
      action: 'Messenger veke',
    },
    recordingOff: {
      subject: 'Bangên di {org} de êdî nayên tomarkirin',
      body: 'Tomarkirina bangan di {org} de hate girtin. Bangên nû nayên tomarkirin.',
      action: 'Messenger veke',
    },
    recordingFailed: {
      subject: 'Bangek di {org} de nehate tomarkirin',
      body: 'Di dema bangekê de li {org} tomarker têk çû. Bang bi xwe qut nebû. Ji bo hûrguliyan rûpela Tomaran binêre.',
      action: 'Tomaran veke',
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
    recordingOn: {
      subject: 'يتم الآن تسجيل المكالمات في {org}',
      body: 'قام مالك {org} بتفعيل تسجيل المكالمات. من الآن فصاعدًا يتم تسجيل كل مكالمة في {org}. لا يمكن الوصول إلى التسجيلات إلا لمالك المؤسسة ومسؤول المنصة.',
      action: 'فتح Messenger',
    },
    recordingOff: {
      subject: 'لم تعد المكالمات في {org} تُسجَّل',
      body: 'تم إيقاف تسجيل المكالمات في {org}. لن تُسجَّل المكالمات الجديدة.',
      action: 'فتح Messenger',
    },
    recordingFailed: {
      subject: 'تعذّر تسجيل مكالمة في {org}',
      body: 'تعطّل المسجّل أثناء مكالمة في {org}. لم تنقطع المكالمة نفسها. راجع صفحة التسجيلات للتفاصيل.',
      action: 'فتح التسجيلات',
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
    recordingOn: {
      subject: '{org} kuruluşundaki aramalar artık kaydediliyor',
      body: '{org} sahibi arama kaydını açtı. Bundan sonra {org} içindeki her arama kaydedilir. Kayıtlara yalnızca kuruluş sahibi ve platform yöneticisi erişebilir.',
      action: "Messenger'ı aç",
    },
    recordingOff: {
      subject: '{org} kuruluşundaki aramalar artık kaydedilmiyor',
      body: '{org} kuruluşunda arama kaydı kapatıldı. Yeni aramalar kaydedilmez.',
      action: "Messenger'ı aç",
    },
    recordingFailed: {
      subject: '{org} kuruluşunda bir arama kaydedilemedi',
      body: '{org} kuruluşundaki bir arama sırasında kayıt cihazı başarısız oldu. Aramanın kendisi kesilmedi. Ayrıntılar için Kayıtlar sayfasına bakın.',
      action: 'Kayıtları aç',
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

/** Subject and body of a template, filled in (used as push notification title/body). */
export function templateText(id: TemplateId, locale: Locale | string | undefined, vars: { org?: string }): { title: string; body: string } {
  const lang: Locale = (['ku', 'ar', 'tr', 'en'] as const).includes(locale as Locale) ? (locale as Locale) : 'en';
  const s = T[lang][id];
  const v = { org: vars.org ?? '', inviter: '', url: '' };
  return { title: fill(s.subject, v), body: fill(s.body, v) };
}
