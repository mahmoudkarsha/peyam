# New texts for a native reader

Texts that were written new for this version. Old texts that were taken over are not here.

## Apps

One line is a file and the first part of its keys, with the number of new texts in each language: the texts themselves are in
`ku.json`, `tr.json` and `ar.json` of that folder.

| Where                                  | Key                | ku  | tr  | ar  | Read by |
| -------------------------------------- | ------------------ | --- | --- | --- | ------- |
| `packages/ui/src/locales/`             | `page.*`           | 4   | 4   | 5   |         |
| `packages/ui/src/locales/`             | `form.*`           | 4   | 5   | 5   |         |
| `packages/ui/src/locales/`             | `list.*`           | 8   | 5   | 9   |         |
| `packages/ui/src/locales/`             | `fieldErrors.*`    | 8   | 8   | 8   |         |
| `packages/ui/src/locales/`             | `errors.*`         | 1   | 1   | 1   |         |
| `packages/ui/src/locales/`             | `confirm.*`        | 3   | 3   | 3   |         |
| `packages/ui/src/locales/`             | `theme.*`          | 1   | 1   | 1   |         |
| `packages/ui/src/locales/`             | `sidebar.*`        | 1   | 1   | 1   |         |
| `packages/ui/src/locales/`             | `breadcrumb.*`     | 2   | 2   | 2   |         |
| `packages/ui/src/locales/`             | `avatar.*`         | 1   | 1   | 0   |         |
| `packages/ui/src/locales/`             | `code.*`           | 1   | 1   | 1   |         |
| `packages/ui/src/locales/`             | `recoveryCodes.*`  | 2   | 2   | 2   |         |
| `packages/ui/src/locales/`             | `setupKey.*`       | 4   | 4   | 4   |         |
| `packages/ui/src/locales/`             | `password.*`       | 8   | 8   | 8   |         |
| `apps/web/src/locales/`                | `account.*`        | 12  | 12  | 12  |         |
| `apps/web/src/locales/`                | `administration.*` | 74  | 82  | 87  |         |
| `apps/web/src/locales/`                | `authentication.*` | 30  | 31  | 30  |         |
| `apps/web/src/locales/`                | `brand.*`          | 5   | 5   | 5   |         |
| `apps/web/src/locales/`                | `calls.*`          | 3   | 3   | 3   |         |
| `apps/web/src/locales/`                | `chats.*`          | 4   | 4   | 5   |         |
| `apps/web/src/locales/`                | `errors.*`         | 34  | 34  | 34  |         |
| `apps/web/src/locales/`                | `invitation.*`     | 15  | 14  | 15  |         |
| `apps/web/src/locales/`                | `menu.*`           | 5   | 5   | 5   |         |
| `apps/web/src/locales/`                | `organization.*`   | 8   | 9   | 9   |         |
| `apps/web/src/locales/`                | `recordings.*`     | 3   | 3   | 3   |         |
| `apps/web/src/locales/`                | `twoFactor.*`      | 25  | 24  | 25  |         |
| `apps/web/src/locales/`                | `recordingNotice.*` | 2   | 2   | 4   |         |
| `apps/operations-console/src/locales/` | `account.*`        | 5   | 5   | 5   |         |
| `apps/operations-console/src/locales/` | `authentication.*` | 15  | 15  | 15  |         |
| `apps/operations-console/src/locales/` | `brand.*`          | 6   | 6   | 6   |         |
| `apps/operations-console/src/locales/` | `errors.*`         | 35  | 35  | 35  |         |
| `apps/operations-console/src/locales/` | `menu.*`           | 11  | 12  | 12  |         |
| `apps/operations-console/src/locales/` | `overview.*`       | 10  | 10  | 11  |         |
| `apps/operations-console/src/locales/` | `twoFactor.*`      | 26  | 25  | 26  |         |
| `apps/operations-console/src/locales/` | `list.*`           | 1   | 1   | 1   |         |
| `apps/operations-console/src/locales/` | `temporaryPassword.*` | 4   | 4   | 4   |         |
| `apps/operations-console/src/locales/` | `customers.*`      | 31  | 31  | 33  |         |
| `apps/operations-console/src/locales/` | `organizations.*`  | 15  | 15  | 18  |         |
| `apps/operations-console/src/locales/` | `users.*`          | 24  | 24  | 22  |         |
| `apps/operations-console/src/locales/` | `invitations.*`    | 11  | 13  | 13  |         |
| `apps/operations-console/src/locales/` | `settings.*`       | 15  | 15  | 15  |         |
| `apps/operations-console/src/locales/` | `mail.*`           | 30  | 30  | 31  |         |
| `apps/operations-console/src/locales/` | `jobs.*`           | 8   | 9   | 8   |         |
| `apps/operations-console/src/locales/` | `auditLog.*`       | 5   | 6   | 6   |         |

## Emails

| Where                                         | Key                                   | ku                                                                                                                                               | tr                                                                                                                                                                     | ar                                                                                                                            | Read by |
| --------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------- |
| Email: invitation to create an account        | `ACCOUNT_INVITATION.subject`          | Tu bo {platform} hatî vexwendin                                                                                                                  | {platform} platformuna davet edildiniz                                                                                                                                 | تمت دعوتك إلى {platform}                                                                                                      |         |
| Email: invitation to create an account        | `ACCOUNT_INVITATION.text`             | Tu hatî vexwendin ku li ser {platform} hesabekî çêkî. Bi vê navnîşana e-nameyê xwe tomar bike. Girêdan heta {date} derbasdar e.                  | {platform} üzerinde bir hesap oluşturmaya davet edildiniz. Bu e-posta adresiyle kaydolun. Bağlantı {date} tarihine kadar geçerlidir.                                   | تمت دعوتك لإنشاء حساب على {platform}. سجّل بعنوان البريد هذا. الرابط صالح حتى {date}.                                          |         |
| Email: invitation to create an account        | `ACCOUNT_INVITATION.action`           | Hesabê min çêke                                                                                                                                  | Hesabımı oluştur                                                                                                                                                       | إنشاء حسابي                                                                                                                   |         |
| Email: the mail server was changed or removed | `MAIL_SERVER_CHANGED.subject`         | Servera e-nameyê ya {platform} hat guhertin                                                                                                      | {platform} e-posta sunucusu değiştirildi                                                                                                                               | تم تغيير خادم البريد في {platform}                                                                                            |         |
| Email: the mail server was changed or removed | `MAIL_SERVER_CHANGED.text`            | {by} servera e-nameyê ya {platform} guhert. Niha ev e: {host}. Heke tu nizanî çima, jê bipirse û li tomara guhertinan binêre.                    | {by}, {platform} e-posta sunucusunu değiştirdi. Yeni sunucu: {host}. Nedenini bilmiyorsanız kendisine sorun ve değişiklik kayıtlarına bakın.                           | قام {by} بتغيير خادم البريد في {platform}. الخادم الآن هو: {host}. إذا لم تكن تعرف السبب، فاسأله وراجع سجل التغييرات.         |         |
| Email: the mail server was changed or removed | `MAIL_SERVER_CHANGED.action`          | Di konsola rêveberiyê de binêre                                                                                                                  | Yönetim konsolunda göster                                                                                                                                              | عرض في لوحة الإدارة                                                                                                           |         |
| Email: the mail server was changed or removed | `MAIL_SERVER_REMOVED.subject`         | Servera e-nameyê ya {platform} hat rakirin                                                                                                       | {platform} e-posta sunucusu kaldırıldı                                                                                                                                 | تمت إزالة خادم البريد في {platform}                                                                                           |         |
| Email: the mail server was changed or removed | `MAIL_SERVER_REMOVED.text`            | {by} servera e-nameyê ya {platform} rakir. Êdî kes e-nameyan wernagire. Heke tu nizanî çima, jê bipirse û li tomara guhertinan binêre.           | {by}, {platform} e-posta sunucusunu kaldırdı. Artık kimse e-posta almıyor. Nedenini bilmiyorsanız kendisine sorun ve değişiklik kayıtlarına bakın.                     | قام {by} بإزالة خادم البريد في {platform}. لن يتلقى أحد أي رسائل بعد الآن. إذا لم تكن تعرف السبب، فاسأله وراجع سجل التغييرات. |         |
| Email: the mail server was changed or removed | `MAIL_SERVER_REMOVED.action`          | Di konsola rêveberiyê de binêre                                                                                                                  | Yönetim konsolunda göster                                                                                                                                              | عرض في لوحة الإدارة                                                                                                           |         |
| Email: test of the mail server                | `TEST_EMAIL.subject`                  | E-nameya ceribandinê ji {platform}                                                                                                               | {platform} test e-postası                                                                                                                                              | رسالة تجريبية من {platform}                                                                                                   |         |
| Email: test of the mail server                | `TEST_EMAIL.text`                     | Ev e-name nîşan dide ku servera e-nameyê dixebite. Rêveberekî platformê ew ji konsola rêveberiyê şand.                                           | Bu e-posta, e-posta sunucusunun çalıştığını gösterir. Bir platform yöneticisi yönetim konsolundan gönderdi.                                                            | تُظهر هذه الرسالة أن خادم البريد يعمل. أرسلها أحد مسؤولي المنصة من لوحة الإدارة.                                               |         |
| Email: welcome of a new owner                 | `OWNER_WELCOME.subject`, only the end | –                                                                                                                                                | {org} kuruluşunuz {platform} üzerinde hazır                                                                                                                            | –                                                                                                                             |         |
| Email: invitation into an organization        | `ORGANIZATION_INVITATION.subject`     | Tu bo rêxistinekê li ser {platform} hatî vexwendin                                                                                               | {platform} üzerinde bir kuruluşa davet edildiniz                                                                                                                       | تمت دعوتك للانضمام إلى مؤسسة على {platform}                                                                                   |         |
| Email: invitation into an organization        | `ORGANIZATION_INVITATION.text`        | "{inviter}" tu vexwendî ku tevlî "{org}" bibî li ser {platform}. Girêdan heta {date} derbasdar e. Heke tu wan nas nakî, vê e-nameyê paşguh bike. | "{inviter}" sizi {platform} üzerinde "{org}" kuruluşuna katılmaya davet etti. Bağlantı {date} tarihine kadar geçerlidir. Onları tanımıyorsanız bu e-postayı yok sayın. | قام "{inviter}" بدعوتك للانضمام إلى "{org}" على {platform}. الرابط صالح حتى {date}. إذا كنت لا تعرفهم، فتجاهل هذه الرسالة.    |         |

## Phone app

| Where                                     | Key                                                                                                                                                                                                                                                                               | ku           | tr           | ar           | Read by |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------ | ------------ | ------- |
| `apps/mobile/lib/l10n/app_{ku,tr,ar}.arb` | every key that is new: `error*`, `fieldError*`, `form*`, `screen*`, `time*`, `secondStep*`, `recovery*`, `temporary*`, `signUp*`, `invite{For,WrongAccount}`, `login*`, `account*`, `handle*`, `*Button`, `passwordHint`, `passwordSet`, `welcomeTo`, `unreachable`, `callsEmpty` | in the files | in the files | in the files |         |
| `apps/mobile/lib/ui/core/ui/dates.dart`   | Kurmanji month names                                                                                                                                                                                                                                                              | in the file  | -            | -            |         |
| `apps/mobile/lib/l10n/app_{ku,tr,ar}.arb`, chats | the chat keys that the old app did not have: `callMissed`, `changePicture`, `channel`, `contactAdded`, `contactsHint`, `copyText`, `deleteChannel`, `deleteGroup`, `fileActions`, `fileRefused`, `fileSaved`, `fileTooLargeFor`, `fromGallery`, `group`, `groupHint`, `handleNotFound`, `leaveButton`, `linkNotOpened`, `loadOlder`, `memberActions`, `memberCount`, `messageUnknown`, `microphoneRefused`, `newConversation`, `permissionRefused`, `quoteUnavailable`, `recordingOnBody`, `removeContact`, `removePicture`, `renameButton`, `shareFile`, `statusChecking`, `statusWaiting`, `unreadCount`, `videoFailed`, `voicePosition`, `errorPasswordNeeded`, `errorSecondFactorNeeded`, `errorConfirmationFailed`, `errorMailServerMissing`, `errorFileStorageUnavailable`, `errorIdempotencyKeyReused`, `errorOrganizationLimitReached`, `errorOrganizationSlugTaken`, `errorCustomerNotFound`, `errorCustomerOwnerActive`, `errorCustomerLimitBelowOrganizations`, `errorPlatformUserNotFound`, `errorPlatformUserSelfBan`, `errorMailHostNotAllowed`, `errorMailPasswordRequired`, `errorMailTestFailed`, `errorJobNotFound`, `errorJobNotFailed`, `errorAccountInOtherCustomer`, `errorInvitationNotPending`, `errorInvitationOtherAddress` |  |  |  |  |
| `apps/mobile/ios/Runner/{ku,tr,ar}.lproj/InfoPlist.strings` | why the app asks for camera, microphone and photos | | | | |
| `apps/mobile/lib/l10n/app_{ku,tr,ar}.arb`, contacts, calls, notifications | `errorContactsFull`, `contactsHint`, `callReconnecting`, `callUnmute`, `callReturn`, `callYou`, `callCameraPicture`, `callScreenPicture`, `callPersonActions`, `callRecordedNotice`, `callStartAgain`, `callOngoingNotification`, `pushTitle`, `pushAskTitle`, `pushAskBody`, `pushAllow`, `pushLater`, `pushSwitchHint`, `pushUnavailable`, `pushDenied`, `pushFailed`. `callRecordedNotice` names only the owners of the organization (ADR 0006); the old text also named the platform administrator | in the files | in the files | in the files |         |
| `apps/mobile/ios/Runner/{ku,tr,ar}.lproj/InfoPlist.strings` | the texts of camera and microphone now also name calls | in the files | in the files | in the files |         |
