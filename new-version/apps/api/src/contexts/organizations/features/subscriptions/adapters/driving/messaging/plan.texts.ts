import type { EmailTexts } from "@/shared/email/email-writer.js";
import type { PlanLetterKind } from "../../../application/ports/plan-mail.js";

/** What the owners and the super admins read about a plan. `{customer}` is the customer, and `{day}` the end of what is paid. */
export const PLAN_TEXTS: Readonly<Record<PlanLetterKind, EmailTexts>> = {
  ENDS_SOON_FOR_OWNERS: {
    ku: {
      subject: "Plana {customer} di {day} de bi dawî dibe",
      text: "Plana te ya li ser {platform} heta {day} hatiye dayîn. Ji kerema xwe wê dirêj bike, da ku her tişt bixebite. Tiştek nayê jêbirin.",
    },
    ar: {
      subject: "تنتهي خطة {customer} في {day}",
      text: "خطتك على {platform} مدفوعة حتى {day}. يرجى تمديدها ليستمر كل شيء بالعمل. لن يُحذف أي شيء.",
    },
    tr: {
      subject: "{customer} planı {day} tarihinde sona eriyor",
      text: "{platform} üzerindeki planınız {day} tarihine kadar ödendi. Her şeyin çalışmaya devam etmesi için lütfen uzatın. Hiçbir şey silinmez.",
    },
    en: {
      subject: "The plan of {customer} ends on {day}",
      text: "Your plan on {platform} is paid until {day}. Please extend it, so that everything goes on working. Nothing is deleted.",
    },
  },
  ENDS_SOON_FOR_US: {
    ku: {
      subject: "{platform}: plana {customer} di {day} de bi dawî dibe",
      text: "{customer} heta {day} daye. Fatûreya din bişîne.",
    },
    ar: {
      subject: "{platform}: تنتهي خطة {customer} في {day}",
      text: "خطة {customer} مدفوعة حتى {day}. أرسل الفاتورة التالية.",
    },
    tr: {
      subject: "{platform}: {customer} planı {day} tarihinde sona eriyor",
      text: "{customer} {day} tarihine kadar ödedi. Bir sonraki faturayı gönderin.",
    },
    en: {
      subject: "{platform}: the plan of {customer} ends on {day}",
      text: "{customer} has paid until {day}. Send the next invoice.",
    },
  },
  STORAGE_NEARLY_FULL_FOR_OWNERS: {
    ku: {
      subject: "Cihê {customer} hema tijî ye",
      text: "Ji sedî 80 an zêdetir ji cihê te yê li ser {platform} tijî ye. Dema ku tijî bibe, pelên nû nayên wergirtin.",
    },
    ar: {
      subject: "مساحة التخزين لدى {customer} شبه ممتلئة",
      text: "تم استخدام 80٪ أو أكثر من مساحة التخزين لديك على {platform}. عندما تمتلئ لن تُقبل ملفات جديدة.",
    },
    tr: {
      subject: "{customer} depolama alanı neredeyse dolu",
      text: "{platform} üzerindeki depolama alanınızın yüzde 80'i veya daha fazlası dolu. Dolduğunda yeni dosya kabul edilmez.",
    },
    en: {
      subject: "The storage of {customer} is nearly full",
      text: "80 % or more of your storage on {platform} is used. When it is full, no new files are taken.",
    },
  },
  STORAGE_NEARLY_FULL_FOR_US: {
    ku: {
      subject: "{platform}: cihê {customer} hema tijî ye",
      text: "{customer} ji sedî 80 an zêdetir ji cihê xwe bi kar aniye.",
    },
    ar: {
      subject: "{platform}: مساحة التخزين لدى {customer} شبه ممتلئة",
      text: "استخدم {customer} 80٪ أو أكثر من مساحة التخزين.",
    },
    tr: {
      subject: "{platform}: {customer} depolama alanı neredeyse dolu",
      text: "{customer} depolama alanının yüzde 80'ini veya daha fazlasını kullandı.",
    },
    en: {
      subject: "{platform}: the storage of {customer} is nearly full",
      text: "{customer} uses 80 % or more of its storage.",
    },
  },
  STORAGE_FULL_FOR_OWNERS: {
    ku: {
      subject: "Cihê {customer} tijî ye",
      text: "Cihê te yê li ser {platform} tijî ye, loma pelên nû nayên wergirtin. Pelan jê bibe, an jî planeke mezintir bixwaze. Tiştek bi xwe nayê jêbirin.",
    },
    ar: {
      subject: "مساحة التخزين لدى {customer} ممتلئة",
      text: "مساحة التخزين لديك على {platform} ممتلئة، لذلك لا تُقبل ملفات جديدة. احذف ملفات أو اطلب خطة أكبر. لا يُحذف أي شيء تلقائيًا.",
    },
    tr: {
      subject: "{customer} depolama alanı dolu",
      text: "{platform} üzerindeki depolama alanınız dolu, bu yüzden yeni dosya kabul edilmiyor. Dosya silin veya daha büyük bir plan isteyin. Hiçbir şey kendiliğinden silinmez.",
    },
    en: {
      subject: "The storage of {customer} is full",
      text: "Your storage on {platform} is full, so no new files are taken. Delete files, or ask for a larger plan. Nothing is deleted by itself.",
    },
  },
  STORAGE_FULL_FOR_US: {
    ku: {
      subject: "{platform}: cihê {customer} tijî ye",
      text: "{customer} hemû cihê xwe bi kar aniye. Pelên nû nayên wergirtin.",
    },
    ar: {
      subject: "{platform}: مساحة التخزين لدى {customer} ممتلئة",
      text: "استخدم {customer} مساحة التخزين كلها. لا تُقبل ملفات جديدة.",
    },
    tr: {
      subject: "{platform}: {customer} depolama alanı dolu",
      text: "{customer} depolama alanının tamamını kullandı. Yeni dosya kabul edilmiyor.",
    },
    en: {
      subject: "{platform}: the storage of {customer} is full",
      text: "{customer} uses all of its storage. No new files are taken.",
    },
  },
  RECORDING_OFF_FOR_OWNERS: {
    ku: {
      subject: "Tomarkirina axaftinan ji bo {customer} hat girtin",
      text: "Plana te ya li ser {platform} êdî tomarkirina axaftinan nagire nav xwe, loma ew hat girtin. Tomarên ku hene dimînin.",
    },
    ar: {
      subject: "تم إيقاف تسجيل المكالمات لدى {customer}",
      text: "خطتك على {platform} لم تعد تشمل تسجيل المكالمات، لذلك تم إيقافه. تبقى التسجيلات الموجودة.",
    },
    tr: {
      subject: "{customer} için arama kaydı kapatıldı",
      text: "{platform} üzerindeki planınız artık arama kaydını içermiyor, bu yüzden kapatıldı. Mevcut kayıtlar kalır.",
    },
    en: {
      subject: "Recording of calls was switched off for {customer}",
      text: "Your plan on {platform} no longer includes the recording of calls, so it was switched off. What was recorded stays.",
    },
  },
};
