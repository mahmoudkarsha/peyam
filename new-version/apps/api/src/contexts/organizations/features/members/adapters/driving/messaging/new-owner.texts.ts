import type { EmailTexts } from "@/shared/email/email-writer.js";

/** To every owner when somebody else became one. `{name}` and `{email}` are the new owner, `{org}` is the organization. */
export const NEW_OWNER: EmailTexts = {
  ku: {
    subject: 'Xwediyekî nû yê "{org}" heye',
    text: '{name} ({email}) êdî xwediyê "{org}" li ser {platform} e û her tiştî tê de dibîne. Heke tu li benda vê nebûyî, endaman binêre.',
    action: "Endaman binêre",
  },
  ar: {
    subject: 'هناك مالك جديد لـ "{org}"',
    text: 'أصبح {name} ({email}) مالكًا لـ "{org}" على {platform}، ويستطيع رؤية كل شيء فيها. إذا لم تكن تتوقع ذلك، فراجع الأعضاء.',
    action: "عرض الأعضاء",
  },
  tr: {
    subject: '"{org}" kuruluşunun yeni bir sahibi var',
    text: '{name} ({email}) artık {platform} üzerindeki "{org}" kuruluşunun sahibi ve içindeki her şeyi görebilir. Bunu beklemiyorsanız üyelere bakın.',
    action: "Üyeleri görüntüle",
  },
  en: {
    subject: '"{org}" has a new owner',
    text: '{name} ({email}) is now an owner of "{org}" on {platform} and can see everything in it. If you didn\'t expect this, look at the members.',
    action: "See the members",
  },
};
